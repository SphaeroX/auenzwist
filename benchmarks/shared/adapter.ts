/**
 * Contract between the measuring page (driver) and the two engine adapters. Types only.
 *
 * Files: `benchmarks/three/adapter.ts` and `benchmarks/babylon/adapter.ts` each export
 * `const engineModule: EngineModule`. The driver loads the wanted one with a dynamic import,
 * so that each engine ends up in its own bundle.
 *
 * Order of calls for one run:
 *
 *     data    = createSceneData(params, engineModule.colorSpace)
 *     adapter = engineModule.create({ canvas, data, params, onError })
 *     data.frame.update(first image)
 *     info    = await adapter.start()          // driver checks path, GPU and size
 *     probe   = params.timer ? createGpuProbe(adapter.graphics()) : null
 *     per image i:
 *         data.frame.update(i)                 // shared preparation, timed separately
 *         probe?.beginFrame(i)
 *         adapter.render(i)                    // timed together with the preparation
 *         probe?.endFrame()
 *     adapter.drawCalls(), adapter.gpuMemory()
 *     adapter.dispose()
 *
 * With `params.scene === "empty"` the driver skips `data.frame.update`, and the adapter only
 * clears the canvas: no meshes, no shadow map, no shadow pass.
 */

import type { ColorSpace } from "./color";
import type { MemoryEntry } from "./memory";
import type {
	BenchmarkParams,
	EngineName,
	GraphicsPath,
	OutputMode,
} from "./params";
import type { SceneData } from "./scene-data";

export interface EngineModule {
	readonly engine: EngineName;
	/** Version constant of the loaded library, not of package.json. */
	readonly version: string;
	/** Space the engine lights in: `linear` for three, `srgb` for babylon. */
	readonly colorSpace: ColorSpace;
	/** Must not touch the GPU yet and must not start a render loop. */
	create(options: AdapterOptions): EngineAdapter;
}

export interface AdapterOptions {
	/** In the document, without a context. The adapter sets width and height. */
	canvas: HTMLCanvasElement;
	/**
	 * Shared arrays. Upload them unchanged and in full, never write to them. Matrices are
	 * column-major for column vectors in a right-handed space with y up; Babylon reads the
	 * same bytes as its row-major matrices.
	 */
	data: SceneData;
	params: BenchmarkParams;
	/**
	 * For errors that surface outside a call: lost device or context, uncaptured WebGPU
	 * errors, shader compile errors. Any call makes the run invalid.
	 */
	onError(message: string): void;
}

/** Goes into the result file as `active`. Read back from the engine, never from `params`. */
export interface ActiveProperties {
	engineVersion: string;
	path: GraphicsPath;
	/** Feature level of the WebGPU device, `null` on WebGL2. */
	webgpuFeatureLevel: "core" | "compatibility" | null;
	output: OutputMode;
	/** Real size of the drawing buffer. */
	width: number;
	height: number;
	/** Real sample count of the main pass. */
	msaa: number;
	/** `nearest` is one hard comparison, `bilinear` blends 2x2. `null` without a shadow map. */
	shadowFilter: "nearest" | "bilinear" | null;
	/** Faces drawn into the shadow map. The plan asks for `front`. */
	shadowSide: "front" | "back" | "double" | null;
	/**
	 * Effective bias as a share of the depth range, positive means less shadow, whatever sign
	 * the engine uses. Target: `data.light.shadow.depthBias`.
	 */
	shadowBias: number | null;
	/** Active defines of the near figure material, `null` if the engine has none (three). */
	shaderDefines: string[] | null;
}

export interface StartInfo {
	active: ActiveProperties;
	/** WebGL: unmasked renderer. WebGPU: vendor, architecture, device and description. */
	gpu: string;
	/** `GPUAdapterInfo.isFallbackAdapter`, `null` on WebGL2. */
	isFallbackAdapter: boolean | null;
}

export type GraphicsHandle =
	| {
			path: "webgpu";
			device: GPUDevice;
			/** True if the device was created with the feature `timestamp-query`. */
			timestampQuery: boolean;
	  }
	| { path: "webgl2"; gl: WebGL2RenderingContext };

/**
 * Draw calls of the last rendered image. An instanced draw counts as one. `null` where the
 * engine cannot separate the passes; `total` is always known.
 */
export interface DrawCallCounts {
	main: number | null;
	shadow: number | null;
	/** Fullscreen draws of the engine, such as the output pass of three. */
	output: number | null;
	total: number;
	/** Triangles over all passes, instances included. */
	triangles: number | null;
}

export interface EngineAdapter {
	/**
	 * Creates the engine on exactly `params.path` and uploads the scene. Rejects instead of
	 * falling back to another path or a fallback adapter. When it resolves, all shaders and
	 * textures are ready: one image has been drawn and the GPU has finished it.
	 *
	 * Requirements for the engine setup:
	 * - WebGPU with feature level `compatibility` requested, `timestamp-query` requested if
	 *   `params.timer` is set and the GPU adapter offers it.
	 * - Drawing buffer exactly `params.w` x `params.h`, independent of CSS and pixel ratio.
	 * - No tone mapping, fog, specular light or environment light. The light formula is in
	 *   `SceneLight`; an engine that divides by pi multiplies its light colors by pi.
	 * - Figure culling off. Levels with `capacity` 0 get no mesh.
	 * - Draw order in both passes: buildings by type, figures from near to far, terrain last.
	 * - On WebGPU an opaque canvas (`alphaMode`).
	 * - `params.buildings`: one instanced mesh per type, or one mesh per building with a frozen
	 *   matrix, engine-side culling and the bounding sphere from `BuildingType`.
	 * - No render loop, no render bundles or snapshot rendering, no compute, no GPU timers of
	 *   the engine.
	 */
	start(): Promise<StartInfo>;

	/**
	 * Draws one image from the current content of `data.frame`, synchronously: shadow pass,
	 * main pass and output. On return all commands of the image are submitted. `image` equals
	 * `data.frame.image` and is meant for messages only. Uploads the first `count` instances
	 * of every level and applies `data.frame.camera`. Must not allocate per figure.
	 *
	 * May be called repeatedly with the same image (`freeze`) and must then give the same
	 * picture.
	 *
	 * Masks (`params.mask`), white on black, unlit, no antialiasing beyond `params.msaa`:
	 * - `figures`: figures white, terrain, buildings and background black (they still hide
	 *   figures behind them).
	 * - `shadow`: terrain in the shadow of the sun white, everything else black: lit terrain,
	 *   figures, buildings and background. Figures and buildings still hide the terrain.
	 */
	render(image: number): void;

	/** Native device or context for the shared GPU probe. Valid after `start`. */
	graphics(): GraphicsHandle;

	/** Counts of the last `render`. Not called while measuring. */
	drawCalls(): DrawCallCounts;

	/**
	 * Calculated size of all GPU buffers and textures, render targets included: canvas color
	 * and depth, intermediate targets, shadow depth and Babylon's extra shadow color texture.
	 * Start from `sceneMemory(data)` and correct what the engine stores differently.
	 */
	gpuMemory(): MemoryEntry[];

	/** Frees the engine and all GPU resources. Safe after a failed `start` and when repeated. */
	dispose(): void;
}

/** GPU time of one image in milliseconds. */
export interface GpuSample {
	image: number;
	/** First pass begin to last pass end; on WebGL2 the elapsed time of the whole draw. */
	spanMs: number;
	/** Sum of all passes, `null` on WebGL2. */
	sumMs: number | null;
}

/**
 * GPU probe, one implementation for both engines, built by the driver on `GraphicsHandle`
 * (research document, section 6.5). On WebGPU it wraps `beginRenderPass` of the device's
 * command encoders, on WebGL2 it uses `EXT_disjoint_timer_query_webgl2`.
 */
export interface GpuProbe {
	/** False if the query feature or extension is missing. All samples are then absent. */
	readonly supported: boolean;
	beginFrame(image: number): void;
	/** Call after `render`, when the commands of the image are submitted. */
	endFrame(): void;
	/** Waits for open queries and returns all samples. Disjoint or lost images are missing. */
	finish(): Promise<GpuSample[]>;
	dispose(): void;
}

export type CreateGpuProbe = (graphics: GraphicsHandle) => GpuProbe;
