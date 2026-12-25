/**
 * Three.js adapter for the engine measurement: `WebGPURenderer` on WebGPU or, with
 * `forceWebGL`, on WebGL2. Contract: `../shared/adapter.ts`.
 */

import {
	BackSide,
	BasicShadowMap,
	DoubleSide,
	FrontSide,
	getConsoleFunction,
	LinearSRGBColorSpace,
	NearestFilter,
	NoToneMapping,
	REVISION,
	SRGBColorSpace,
	setConsoleFunction,
	WebGPURenderer,
} from "three/webgpu";
import type {
	ActiveProperties,
	AdapterOptions,
	DrawCallCounts,
	EngineAdapter,
	EngineModule,
	GraphicsHandle,
	StartInfo,
} from "../shared/adapter";
import { type MemoryEntry, textureBytes } from "../shared/memory";
import { sceneMemory } from "../shared/scene-data";
import { type BenchmarkScene, createBenchmarkScene } from "./scene";

/** REVISION is only the middle part of the version, for example "188". */
const VERSION = `0.${REVISION}.0`;

const SIDE_NAMES = {
	[FrontSide]: "front",
	[BackSide]: "back",
	[DoubleSide]: "double",
} as const;

/** Parts of three's backends that its type declarations leave out. */
interface Backend {
	isWebGPUBackend?: boolean;
	isWebGLBackend?: boolean;
	device?: GPUDevice | null;
	compatibilityMode?: boolean | null;
	gl?: WebGL2RenderingContext | null;
}

class ThreeAdapter implements EngineAdapter {
	private readonly options: AdapterOptions;
	private renderer: WebGPURenderer | null = null;
	private world: BenchmarkScene | null = null;
	private restoreConsole: (() => void) | null = null;
	private failure: string | null = null;

	constructor(options: AdapterOptions) {
		this.options = options;
	}

	async start(): Promise<StartInfo> {
		const { canvas, data, params } = this.options;
		this.watchErrors();
		const renderer = new WebGPURenderer({
			canvas,
			forceWebGL: params.path === "webgl2",
			alpha: false,
			samples: params.msaa === 1 ? 0 : params.msaa,
		});
		this.renderer = renderer;
		// Before init: the WebGL backend picks its canvas antialiasing from the output path.
		renderer.outputColorSpace =
			params.output === "srgb" ? SRGBColorSpace : LinearSRGBColorSpace;
		renderer.toneMapping = NoToneMapping;
		renderer.setDrawingBufferSize(params.w, params.h, 1);
		renderer.shadowMap.enabled = params.shadow > 0;
		renderer.shadowMap.type = BasicShadowMap;
		// Three renders a shadow map once per frame of its own clock. `render` ends that frame
		// itself, so every image gets its own shadow pass.
		renderer.frameAutoUpdate = false;
		await renderer.init();

		const graphics = this.graphics();
		if (graphics.path !== params.path) {
			throw new Error(`Three.js started ${graphics.path}, not ${params.path}`);
		}
		const isFallbackAdapter =
			graphics.path === "webgpu"
				? graphics.device.adapterInfo.isFallbackAdapter
				: null;
		if (isFallbackAdapter) {
			throw new Error("Three.js started webgpu on a fallback adapter");
		}

		this.world = createBenchmarkScene(data, params);
		this.world.update();
		await renderer.compileAsync(this.world.scene, this.world.camera);
		// compileAsync leaves out the shadow pass and the output pass. One image prepares both.
		this.render(data.frame.image);
		if (graphics.path === "webgpu") {
			await graphics.device.queue.onSubmittedWorkDone();
		} else {
			graphics.gl.finish();
		}
		if (this.failure) throw new Error(this.failure);
		return {
			active: this.activeProperties(),
			gpu: describeGpu(graphics),
			isFallbackAdapter,
		};
	}

	render(_image: number): void {
		const { renderer, world } = this.started();
		world.update();
		renderer.updateFrame();
		renderer.render(world.scene, world.camera);
	}

	graphics(): GraphicsHandle {
		const backend = this.backend();
		if (backend.isWebGPUBackend && backend.device) {
			const { device } = backend;
			return {
				path: "webgpu",
				device,
				timestampQuery: device.features.has("timestamp-query"),
			};
		}
		if (backend.isWebGLBackend && backend.gl) {
			return { path: "webgl2", gl: backend.gl };
		}
		throw new Error("Three.js has no graphics device");
	}

	/** `triangles` contains the one triangle of the output pass. */
	drawCalls(): DrawCallCounts {
		const { renderer, world } = this.started();
		const { drawCalls: total, triangles } = renderer.info.render;
		const shadow = world.shadowNode?.drawCalls ?? 0;
		const output = renderer.needsFrameBufferTarget ? 1 : 0;
		return { main: total - shadow - output, shadow, output, total, triangles };
	}

	gpuMemory(): MemoryEntry[] {
		const { data, params } = this.options;
		const { renderer, world } = this.started();
		const active = this.activeProperties();
		const { width, height, msaa } = active;
		const entries: MemoryEntry[] = [];
		const texture = (name: string, bytesPerTexel: number, samples = 1) =>
			entries.push({
				name,
				kind: "texture",
				bytes: textureBytes(width, height, bytesPerTexel, samples),
			});

		if (params.scene === "full") {
			const unused = data.figures
				.filter((_, i) => data.frame.levels[i]?.capacity === 0)
				.map(({ name }) => `figure mesh ${name}`);
			// Single buildings get their matrix from the uniform buffers.
			if (params.buildings === "single") unused.push("building matrices");
			entries.push(
				...sceneMemory(data).filter(({ name }) => !unused.includes(name)),
			);
		}
		entries.push({
			name: "uniform buffers",
			kind: "buffer",
			bytes: renderer.info.memory.uniformBuffersSize,
		});
		if (world.shadowNode?.depthTexture) {
			entries.push({
				name: "shadow depth",
				kind: "texture",
				bytes: textureBytes(params.shadow, params.shadow, 4),
			});
		}
		// The converting output pass draws from a float16 image into the canvas, and three
		// keeps a depth buffer for both.
		const converts = renderer.needsFrameBufferTarget;
		if (converts) {
			texture("intermediate color", 8);
			if (msaa > 1) texture("intermediate color, multisampled", 8, msaa);
			texture("intermediate depth", 4, msaa);
		}
		texture("canvas color", 4);
		if (!converts && msaa > 1) texture("canvas color, multisampled", 4, msaa);
		texture("canvas depth", 4, converts ? 1 : msaa);
		return entries;
	}

	dispose(): void {
		const { renderer } = this;
		this.world?.dispose();
		this.world = null;
		this.renderer = null;
		const restore = this.restoreConsole;
		this.restoreConsole = null;
		if (!renderer) {
			restore?.();
			return;
		}
		void renderer.dispose().finally(() => restore?.());
	}

	private started(): { renderer: WebGPURenderer; world: BenchmarkScene } {
		const { renderer, world } = this;
		if (!renderer || !world) throw new Error("Three.js adapter is not started");
		return { renderer, world };
	}

	private backend(): Backend {
		if (!this.renderer) throw new Error("Three.js adapter is not started");
		return this.renderer.backend as unknown as Backend;
	}

	/**
	 * Three reports lost devices, uncaptured WebGPU errors and failed shaders of both paths
	 * through its console function. They still reach the console.
	 */
	private watchErrors(): void {
		const previous = getConsoleFunction();
		setConsoleFunction((type, message, ...rest) => {
			console[type](message, ...rest);
			if (type !== "error") return;
			this.failure ??= message;
			this.options.onError(message);
		});
		this.restoreConsole = () => setConsoleFunction(previous);
	}

	private activeProperties(): ActiveProperties {
		const { renderer, world } = this.started();
		const graphics = this.graphics();
		const depthTexture = world.shadowNode?.depthTexture;
		const canvasSamples =
			graphics.path === "webgl2" && !renderer.needsFrameBufferTarget
				? graphics.gl.getParameter(graphics.gl.SAMPLES)
				: renderer.samples;
		return {
			engineVersion: VERSION,
			path: graphics.path,
			webgpuFeatureLevel:
				graphics.path === "webgl2"
					? null
					: this.backend().compatibilityMode
						? "compatibility"
						: "core",
			output: renderer.outputColorSpace === SRGBColorSpace ? "srgb" : "linear",
			width: renderer.domElement.width,
			height: renderer.domElement.height,
			msaa: Math.max(1, canvasSamples),
			shadowFilter: depthTexture
				? depthTexture.magFilter === NearestFilter
					? "nearest"
					: "bilinear"
				: null,
			shadowSide:
				world.shadowSide === null || !depthTexture
					? null
					: SIDE_NAMES[world.shadowSide],
			shadowBias: world.shadowNode ? -world.shadowNode.shadow.bias : null,
			shaderDefines: null,
		};
	}
}

function describeGpu(graphics: GraphicsHandle): string {
	if (graphics.path === "webgpu") {
		const { vendor, architecture, device, description } =
			graphics.device.adapterInfo;
		return [vendor, architecture, device, description]
			.filter(Boolean)
			.join(" ");
	}
	const { gl } = graphics;
	const info = gl.getExtension("WEBGL_debug_renderer_info");
	return String(
		gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
	);
}

export const engineModule: EngineModule = {
	engine: "three",
	version: VERSION,
	colorSpace: "linear",
	create: (options) => new ThreeAdapter(options),
};
