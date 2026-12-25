/** GPU time for both engines alike: research document, section 6.5. */

import type {
	CreateGpuProbe,
	GpuProbe,
	GpuSample,
	GraphicsHandle,
} from "../shared/adapter";
import type { GraphicsPath } from "../shared/params";
import type { FrameSeries } from "../shared/result";

const NS_PER_MS = 1e6;
/** Images in flight before samples are skipped. */
const SLOTS = 8;
const MAX_PASSES = 32;
const FINISH_TIMEOUT_MS = 5000;

/** One entry per measured image, `null` where the sample was lost. */
export function alignGpuTimes(
	samples: readonly GpuSample[],
	count: number,
	path: GraphicsPath,
): Pick<FrameSeries, "gpuSpanMs" | "gpuSumMs"> {
	const spans = new Array<number | null>(count).fill(null);
	const sums = new Array<number | null>(count).fill(null);
	for (const { image, spanMs, sumMs } of samples) {
		if (image >= count) continue;
		spans[image] = spanMs;
		sums[image] = sumMs;
	}
	return { gpuSpanMs: spans, gpuSumMs: path === "webgpu" ? sums : null };
}

const UNSUPPORTED: GpuProbe = {
	supported: false,
	beginFrame() {},
	endFrame() {},
	finish: () => Promise.resolve([]),
	dispose() {},
};

/** GPUBufferUsage, spelled out because the global only exists in the browser. */
const USAGE = { MAP_READ: 1, COPY_SRC: 4, COPY_DST: 8, QUERY_RESOLVE: 512 };

interface Slot {
	queries: GPUQuerySet;
	resolved: GPUBuffer;
	readable: GPUBuffer;
}

function createWebgpuProbe(device: GPUDevice): GpuProbe {
	const bytes = MAX_PASSES * 2 * 8;
	const slots: Slot[] = Array.from({ length: SLOTS }, () => ({
		queries: device.createQuerySet({
			type: "timestamp",
			count: MAX_PASSES * 2,
		}),
		resolved: device.createBuffer({
			size: bytes,
			usage: USAGE.QUERY_RESOLVE | USAGE.COPY_SRC,
		}),
		readable: device.createBuffer({
			size: bytes,
			usage: USAGE.COPY_DST | USAGE.MAP_READ,
		}),
	}));
	const free = [...slots];
	const reading = new Set<Promise<void>>();
	const samples: GpuSample[] = [];
	let slot: Slot | null = null;
	let image = 0;
	let passes = 0;

	const original = device.createCommandEncoder;
	const createEncoder = original.bind(device);
	device.createCommandEncoder = (descriptor) => {
		const encoder = createEncoder(descriptor);
		const beginRenderPass = encoder.beginRenderPass.bind(encoder);
		encoder.beginRenderPass = (pass) => {
			if (!slot) return beginRenderPass(pass);
			if (pass.timestampWrites) {
				throw new Error("The engine uses its own GPU timer");
			}
			if (passes === MAX_PASSES) throw new Error("Too many render passes");
			const first = 2 * passes++;
			// Engines reuse their descriptor, so it must stay unchanged.
			return beginRenderPass({
				...pass,
				timestampWrites: {
					querySet: slot.queries,
					beginningOfPassWriteIndex: first,
					endOfPassWriteIndex: first + 1,
				},
			});
		};
		return encoder;
	};

	async function read(used: Slot, count: number, of: number): Promise<void> {
		await used.readable.mapAsync(1);
		const times = new BigUint64Array(used.readable.getMappedRange());
		let first: bigint | null = null;
		let last = 0n;
		let sum = 0n;
		let complete = count > 0;
		for (let i = 0; i < count; i++) {
			const begin = times[2 * i] as bigint;
			const end = times[2 * i + 1] as bigint;
			// Zero stands for a pass that was never submitted.
			if (begin === 0n || end < begin) complete = false;
			if (first === null || begin < first) first = begin;
			if (end > last) last = end;
			sum += end - begin;
		}
		used.readable.unmap();
		free.push(used);
		if (!complete || first === null) return;
		samples.push({
			image: of,
			spanMs: Number(last - first) / NS_PER_MS,
			sumMs: Number(sum) / NS_PER_MS,
		});
	}

	return {
		supported: true,
		beginFrame(next) {
			slot = free.pop() ?? null;
			image = next;
			passes = 0;
		},
		endFrame() {
			const used = slot;
			slot = null;
			if (!used) return;
			if (passes === 0) {
				free.push(used);
				return;
			}
			const encoder = createEncoder();
			const size = passes * 2 * 8;
			encoder.resolveQuerySet(used.queries, 0, passes * 2, used.resolved, 0);
			encoder.copyBufferToBuffer(used.resolved, 0, used.readable, 0, size);
			device.queue.submit([encoder.finish()]);
			const task = read(used, passes, image)
				// A lost device is reported by the adapter; the sample is just missing.
				.catch(() => {})
				.finally(() => reading.delete(task));
			reading.add(task);
		},
		async finish() {
			await Promise.race([
				Promise.all(reading),
				new Promise((resolve) => setTimeout(resolve, FINISH_TIMEOUT_MS)),
			]);
			return samples.sort((a, b) => a.image - b.image);
		},
		dispose() {
			device.createCommandEncoder = original;
			for (const { queries, resolved, readable } of slots) {
				queries.destroy();
				resolved.destroy();
				readable.destroy();
			}
		},
	};
}

/** EXT_disjoint_timer_query_webgl2, which the DOM types do not know. */
interface TimerExtension {
	TIME_ELAPSED_EXT: number;
	GPU_DISJOINT_EXT: number;
}

function createWebglProbe(gl: WebGL2RenderingContext): GpuProbe {
	const timer = gl.getExtension(
		"EXT_disjoint_timer_query_webgl2",
	) as TimerExtension | null;
	if (!timer) return UNSUPPORTED;
	const pending: { query: WebGLQuery; image: number }[] = [];
	const free: WebGLQuery[] = [];
	const samples: GpuSample[] = [];
	let active = false;

	/** Collects finished queries, oldest first. */
	const poll = () => {
		if (pending.length === 0) return;
		if (gl.getParameter(timer.GPU_DISJOINT_EXT)) {
			for (const { query } of pending.splice(0)) gl.deleteQuery(query);
			return;
		}
		for (;;) {
			const oldest = pending[0];
			if (!oldest) return;
			const { query, image } = oldest;
			if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return;
			const elapsed = gl.getQueryParameter(query, gl.QUERY_RESULT) as number;
			samples.push({ image, spanMs: elapsed / NS_PER_MS, sumMs: null });
			pending.shift();
			free.push(query);
		}
	};

	return {
		supported: true,
		beginFrame(image) {
			poll();
			if (pending.length >= SLOTS) return;
			const query = free.pop() ?? gl.createQuery();
			if (!query) return;
			gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
			pending.push({ query, image });
			active = true;
		},
		endFrame() {
			if (active) gl.endQuery(timer.TIME_ELAPSED_EXT);
			active = false;
		},
		async finish() {
			const deadline = Date.now() + FINISH_TIMEOUT_MS;
			poll();
			while (pending.length > 0 && Date.now() < deadline) {
				await new Promise((resolve) => setTimeout(resolve, 10));
				poll();
			}
			return samples;
		},
		dispose() {
			for (const { query } of pending.splice(0)) gl.deleteQuery(query);
			for (const query of free.splice(0)) gl.deleteQuery(query);
		},
	};
}

export const createGpuProbe: CreateGpuProbe = (graphics: GraphicsHandle) => {
	if (graphics.path === "webgl2") return createWebglProbe(graphics.gl);
	return graphics.timestampQuery
		? createWebgpuProbe(graphics.device)
		: UNSUPPORTED;
};
