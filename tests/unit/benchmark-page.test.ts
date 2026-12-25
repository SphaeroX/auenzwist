import { describe, expect, it } from "vitest";
import {
	type FrameClock,
	measureFrames,
} from "../../benchmarks/run/frame-loop";
import { alignGpuTimes, createGpuProbe } from "../../benchmarks/run/gpu-probe";
import { checkStart } from "../../benchmarks/run/start-check";
import type { StartInfo } from "../../benchmarks/shared/adapter";
import { parseParams } from "../../benchmarks/shared/params";

/** Display with a fixed interval. `work` advances the clock by hand. */
function fakeClock(intervalMs: number) {
	let now = 0;
	const clock: FrameClock & { spend(ms: number): void } = {
		now: () => now,
		spend: (ms) => {
			now += ms;
		},
		requestFrame: (callback) => {
			queueMicrotask(() => {
				now = (Math.floor(now / intervalMs) + 1) * intervalMs;
				callback(now);
			});
		},
	};
	return clock;
}

function run(
	intervalMs: number,
	options: { warm?: number; dur?: number; abortAt?: number } = {},
) {
	const clock = fakeClock(intervalMs);
	const images: number[] = [];
	const measured: (number | null)[] = [];
	const result = measureFrames({
		warmSeconds: options.warm ?? 0,
		minSeconds: options.dur ?? 12,
		clock,
		prepare: (image) => {
			images.push(image);
			clock.spend(1);
		},
		draw: (_image, sample) => {
			measured.push(sample);
			clock.spend(2);
		},
		aborted: () => images.length >= (options.abortAt ?? Infinity),
	});
	return { result, images, measured };
}

describe("frame loop", () => {
	it("measures at least the given time", async () => {
		const { dtMs, cpuMs, prepareMs } = await run(10).result;
		expect(dtMs).toHaveLength(1200);
		expect(dtMs.every((dt) => dt === 10)).toBe(true);
		expect(cpuMs).toEqual(Array(1200).fill(3));
		expect(prepareMs).toEqual(Array(1200).fill(1));
	});

	it("goes on until 300 images are measured", async () => {
		// 300 images at 50 ms take 15 s, longer than 12 s.
		expect((await run(50).result).dtMs).toHaveLength(300);
	});

	it("ends after 30 s even with fewer images", async () => {
		expect((await run(200).result).dtMs).toHaveLength(150);
	});

	it("restarts the image sequence after the warm-up", async () => {
		const { result, images, measured } = run(10, { warm: 5, dur: 4 });
		expect((await result).dtMs).toHaveLength(400);
		const start = measured.indexOf(0);
		expect(start).toBe(500);
		expect(images.slice(0, 3)).toEqual([0, 1, 2]);
		expect(images.slice(start, start + 3)).toEqual([0, 1, 2]);
		expect(measured.slice(0, start).every((v) => v === null)).toBe(true);
		expect(measured.slice(start)).toEqual([...Array(400).keys()]);
	});

	it("stops early when aborted", async () => {
		expect((await run(10, { abortAt: 20 }).result).dtMs.length).toBeLessThan(
			21,
		);
	});
});

describe("checks after the engine start", () => {
	const params = parseParams("?engine=three&path=webgpu&gpu=intel");
	const good: StartInfo = {
		active: {
			engineVersion: "0.188.0",
			path: "webgpu",
			webgpuFeatureLevel: "core",
			output: "srgb",
			width: 1600,
			height: 900,
			msaa: 1,
			shadowFilter: "nearest",
			shadowSide: "front",
			shadowBias: 0,
			shaderDefines: null,
		},
		gpu: "Intel(R) UHD Graphics",
		isFallbackAdapter: false,
	};
	const changed = (active: Partial<StartInfo["active"]>): StartInfo => ({
		...good,
		active: { ...good.active, ...active },
	});

	it("accepts the wanted setup", () => {
		expect(checkStart(params, good)).toEqual([]);
	});

	it.each([
		["path", changed({ path: "webgl2", webgpuFeatureLevel: null })],
		["GPU", { ...good, gpu: "NVIDIA GeForce RTX 4080" }],
		["fallback", { ...good, isFallbackAdapter: true }],
		["size", changed({ width: 1599 })],
		["MSAA", changed({ msaa: 4 })],
		["output", changed({ output: "linear" })],
	])("rejects a wrong %s", (word, info) => {
		const errors = checkStart(params, info);
		expect(errors).toHaveLength(1);
		expect(errors[0]).toContain(word);
	});

	it("rejects active specular light in Babylon.js", () => {
		const defines = ["NUM_BONE_INFLUENCERS 2", "SPECULARTERM"];
		expect(
			checkStart(params, changed({ shaderDefines: defines })),
		).toHaveLength(1);
	});
});

/** Just enough WebGPU for the probe. Each pass takes the listed times in ns. */
function fakeDevice(times: [bigint, bigint][], timestampQuery = true) {
	const descriptors: GPURenderPassDescriptor[] = [];
	let pass = 0;
	const memory = new BigUint64Array(64);
	const encoder = () => ({
		beginRenderPass: (descriptor: GPURenderPassDescriptor) => {
			descriptors.push(descriptor);
			const writes = descriptor.timestampWrites;
			const time = times[pass++ % times.length] as [bigint, bigint];
			if (writes) {
				memory[writes.beginningOfPassWriteIndex as number] = time[0];
				memory[writes.endOfPassWriteIndex as number] = time[1];
			}
			return {};
		},
		resolveQuerySet: () => {},
		copyBufferToBuffer: () => {},
		finish: () => ({}),
	});
	const device = {
		createQuerySet: () => ({ destroy: () => {} }),
		createBuffer: () => ({
			mapAsync: () => Promise.resolve(),
			getMappedRange: () => memory.slice().buffer,
			unmap: () => {},
			destroy: () => {},
		}),
		createCommandEncoder: encoder,
		queue: { submit: () => {} },
	} as unknown as GPUDevice;
	return {
		descriptors,
		device,
		graphics: { path: "webgpu", device, timestampQuery } as const,
	};
}

describe("GPU probe on WebGPU", () => {
	const pass = { colorAttachments: [] } as GPURenderPassDescriptor;

	it("reports the span and the sum of all passes", async () => {
		const { graphics, device, descriptors } = fakeDevice([
			[1_000_000n, 3_000_000n],
			[4_000_000n, 9_000_000n],
		]);
		const probe = createGpuProbe(graphics);
		expect(probe.supported).toBe(true);
		for (const image of [0, 1]) {
			probe.beginFrame(image);
			device.createCommandEncoder().beginRenderPass(pass);
			device.createCommandEncoder().beginRenderPass(pass);
			probe.endFrame();
		}
		expect(await probe.finish()).toEqual([
			{ image: 0, spanMs: 8, sumMs: 7 },
			{ image: 1, spanMs: 8, sumMs: 7 },
		]);
		expect(pass.timestampWrites).toBeUndefined();
		expect(descriptors[0]?.colorAttachments).toBe(pass.colorAttachments);
	});

	it("drops images with a pass that never reached the GPU", async () => {
		const { graphics, device } = fakeDevice([[0n, 0n]]);
		const probe = createGpuProbe(graphics);
		probe.beginFrame(0);
		device.createCommandEncoder().beginRenderPass(pass);
		probe.endFrame();
		expect(await probe.finish()).toEqual([]);
	});

	it("leaves passes outside of a frame alone and restores the device", () => {
		const { graphics, device, descriptors } = fakeDevice([[1n, 2n]]);
		const original = device.createCommandEncoder;
		const probe = createGpuProbe(graphics);
		device.createCommandEncoder().beginRenderPass(pass);
		expect(descriptors[0]?.timestampWrites).toBeUndefined();
		probe.dispose();
		expect(device.createCommandEncoder).toBe(original);
	});

	it("is unsupported without the feature", async () => {
		const probe = createGpuProbe(fakeDevice([[1n, 2n]], false).graphics);
		expect(probe.supported).toBe(false);
		probe.beginFrame(0);
		probe.endFrame();
		expect(await probe.finish()).toEqual([]);
	});
});

describe("GPU times per image", () => {
	const samples = [
		{ image: 0, spanMs: 8, sumMs: 7 },
		{ image: 2, spanMs: 6, sumMs: 5 },
		{ image: 3, spanMs: 1, sumMs: 1 },
	];

	it("keeps span and sum apart and marks lost samples", () => {
		expect(alignGpuTimes(samples, 3, "webgpu")).toEqual({
			gpuSpanMs: [8, null, 6],
			gpuSumMs: [7, null, 5],
		});
	});

	it("has no sum on WebGL2", () => {
		const elapsed = samples.map((sample) => ({ ...sample, sumMs: null }));
		expect(alignGpuTimes(elapsed, 3, "webgl2")).toEqual({
			gpuSpanMs: [8, null, 6],
			gpuSumMs: null,
		});
	});
});

describe("GPU probe on WebGL2", () => {
	function fakeGl(disjointAt: number | null) {
		let made = 0;
		let checks = 0;
		const extension = { TIME_ELAPSED_EXT: 1, GPU_DISJOINT_EXT: 2 };
		return {
			QUERY_RESULT: 3,
			QUERY_RESULT_AVAILABLE: 4,
			getExtension: () => extension,
			createQuery: () => ({ id: ++made }),
			deleteQuery: () => {},
			beginQuery: () => {},
			endQuery: () => {},
			getParameter: () => checks++ === disjointAt,
			getQueryParameter: (query: { id: number }, name: number) =>
				name === 4 ? true : query.id * 1_000_000,
		} as unknown as WebGL2RenderingContext;
	}
	const frames = async (disjointAt: number | null) => {
		const probe = createGpuProbe({ path: "webgl2", gl: fakeGl(disjointAt) });
		probe.beginFrame(0);
		probe.endFrame();
		return probe.finish();
	};

	it("reports the elapsed time and no sum", async () => {
		expect(await frames(null)).toEqual([{ image: 0, spanMs: 1, sumMs: null }]);
	});

	it("drops samples after a disjoint event", async () => {
		expect(await frames(0)).toEqual([]);
	});

	it("is unsupported without the extension", () => {
		const gl = {
			getExtension: () => null,
		} as unknown as WebGL2RenderingContext;
		expect(createGpuProbe({ path: "webgl2", gl }).supported).toBe(false);
	});
});
