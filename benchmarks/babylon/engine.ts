import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import { Engine } from "@babylonjs/core/Engines/engine";
import { WebGPUEngine } from "@babylonjs/core/Engines/webgpuEngine";
import type { ActiveProperties, GraphicsHandle } from "../shared/adapter";
import type { BenchmarkParams } from "../shared/params";

export interface GraphicsContext {
	engine: AbstractEngine;
	graphics: GraphicsHandle;
	gpu: string;
	isFallbackAdapter: boolean | null;
	featureLevel: ActiveProperties["webgpuFeatureLevel"];
	/** Samples per pixel of the canvas. */
	samples: number;
}

/** Options for both paths. Power preference is left open: a start switch picks the GPU. */
const SHARED_OPTIONS = {
	stencil: false,
	audioEngine: false,
	// A lost context ends the run, so nothing is kept for restoring it.
	doNotHandleContextLost: true,
	adaptToDeviceRatio: false,
};

async function createWebGpu(
	canvas: HTMLCanvasElement,
	params: BenchmarkParams,
	onError: (message: string) => void,
): Promise<GraphicsContext> {
	if (!navigator.gpu) throw new Error("WebGPU is not available");
	// Babylon drops the features the adapter does not offer.
	const requiredFeatures: GPUFeatureName[] = ["core-features-and-limits"];
	if (params.timer) requiredFeatures.push("timestamp-query");
	const engine = new WebGPUEngine(canvas, {
		...SHARED_OPTIONS,
		antialias: params.msaa > 1,
		// Opaque canvas, as in the other engine. Otherwise the browser blends it with the page.
		premultipliedAlpha: false,
		featureLevel: "compatibility",
		deviceDescriptor: { requiredFeatures },
	});
	await engine.initAsync();
	const device = engine._device;
	device.addEventListener("uncapturederror", ({ error }) => {
		onError(`WebGPU: ${error.message}`);
	});
	void device.lost.then(({ reason, message }) => {
		if (!engine.isDisposed) onError(`WebGPU device lost: ${reason} ${message}`);
	});
	const info = device.adapterInfo;
	return {
		engine,
		graphics: {
			path: "webgpu",
			device,
			timestampQuery: device.features.has("timestamp-query"),
		},
		gpu: [info.vendor, info.architecture, info.device, info.description]
			.filter(Boolean)
			.join(" "),
		isFallbackAdapter: info.isFallbackAdapter,
		featureLevel: device.features.has("core-features-and-limits")
			? "core"
			: "compatibility",
		samples: engine.currentSampleCount,
	};
}

function createWebGl2(
	canvas: HTMLCanvasElement,
	params: BenchmarkParams,
	onError: (message: string) => void,
): GraphicsContext {
	const engine = new Engine(canvas, params.msaa > 1, SHARED_OPTIONS, false);
	if (engine.webGLVersion !== 2) {
		engine.dispose();
		throw new Error("WebGL2 is not available");
	}
	canvas.addEventListener("webglcontextlost", () => {
		if (!engine.isDisposed) onError("WebGL context lost");
	});
	const gl = engine._gl;
	const names = gl.getExtension("WEBGL_debug_renderer_info");
	return {
		engine,
		graphics: { path: "webgl2", gl },
		gpu: String(
			gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
		),
		isFallbackAdapter: null,
		featureLevel: null,
		samples: Math.max(1, gl.getParameter(gl.SAMPLES) as number),
	};
}

/** Creates the engine on exactly the requested path, without `EngineFactory`. */
export async function createGraphics(
	canvas: HTMLCanvasElement,
	params: BenchmarkParams,
	onError: (message: string) => void,
): Promise<GraphicsContext> {
	const context =
		params.path === "webgpu"
			? await createWebGpu(canvas, params, onError)
			: createWebGl2(canvas, params, onError);
	context.engine.setSize(params.w, params.h);
	return context;
}
