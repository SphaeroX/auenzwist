/** Creates the engine on WebGPU or WebGL2. */

import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import { Engine } from "@babylonjs/core/Engines/engine";
import { WebGPUEngine } from "@babylonjs/core/Engines/webgpuEngine";
import { isIntel, startQuality } from "./quality";
import type { Quality } from "./view";

export type GraphicsPath = "webgpu" | "webgl2";

export interface Graphics {
	engine: AbstractEngine;
	path: GraphicsPath;
	gpu: string;
}

const OPTIONS = {
	stencil: false,
	audioEngine: false,
	doNotHandleContextLost: true,
	adaptToDeviceRatio: false,
};

/** Edges are smoothed only where the GPU has power to spare. */
const smooths = (quality: Quality | "auto", gpu: string): boolean =>
	(quality === "auto" ? startQuality(gpu) : quality) !== "low";

function describe(info: GPUAdapterInfo): string {
	return [info.vendor, info.architecture, info.device, info.description]
		.filter(Boolean)
		.join(" ");
}

async function findAdapter(): Promise<GPUAdapter | null> {
	try {
		return (await navigator.gpu?.requestAdapter()) ?? null;
	} catch {
		return null;
	}
}

async function createWebGpu(
	canvas: HTMLCanvasElement,
	gpu: string,
	quality: Quality | "auto",
	onError: (message: string) => void,
): Promise<Graphics> {
	const engine = new WebGPUEngine(canvas, {
		...OPTIONS,
		antialias: smooths(quality, gpu),
		// Opaque canvas: the page never shines through.
		premultipliedAlpha: false,
		featureLevel: "compatibility",
		deviceDescriptor: { requiredFeatures: ["core-features-and-limits"] },
	});
	await engine.initAsync();
	const device = engine._device;
	device.addEventListener("uncapturederror", ({ error }) =>
		onError(`WebGPU: ${error.message}`),
	);
	void device.lost.then(({ message }) => {
		if (!engine.isDisposed) onError(`WebGPU device lost: ${message}`);
	});
	return { engine, path: "webgpu", gpu: describe(device.adapterInfo) || gpu };
}

/** Name of the GPU on WebGL2, asked on a canvas of its own. */
function webGlName(): string {
	const context = document.createElement("canvas").getContext("webgl2");
	if (!context) return "";
	const names = context.getExtension("WEBGL_debug_renderer_info");
	const name = String(
		context.getParameter(
			names ? names.UNMASKED_RENDERER_WEBGL : context.RENDERER,
		),
	);
	context.getExtension("WEBGL_lose_context")?.loseContext();
	return name;
}

function createWebGl2(
	canvas: HTMLCanvasElement,
	quality: Quality | "auto",
	onError: (message: string) => void,
): Graphics {
	const gpu = webGlName();
	const engine = new Engine(canvas, smooths(quality, gpu), {
		...OPTIONS,
		powerPreference: "high-performance",
	});
	if (engine.webGLVersion !== 2) {
		engine.dispose();
		throw new Error("WebGL2 is not available");
	}
	canvas.addEventListener("webglcontextlost", () => {
		if (!engine.isDisposed) onError("WebGL context lost");
	});
	return { engine, path: "webgl2", gpu };
}

/**
 * WebGPU by default, WebGL2 on Intel graphics, where it was measured to be faster, and
 * where WebGPU is missing or fails.
 */
export async function createGraphics(
	canvas: HTMLCanvasElement,
	quality: Quality | "auto",
	path: GraphicsPath | undefined,
	onError: (message: string) => void,
): Promise<Graphics> {
	if (path === "webgl2") return createWebGl2(canvas, quality, onError);
	const adapter = await findAdapter();
	const gpu = adapter ? describe(adapter.info) : "";
	if (path === "webgpu") {
		if (!adapter) throw new Error("WebGPU is not available");
		return createWebGpu(canvas, gpu, quality, onError);
	}
	if (adapter && !isIntel(gpu) && !adapter.info.isFallbackAdapter) {
		try {
			return await createWebGpu(canvas, gpu, quality, onError);
		} catch (error) {
			console.warn("WebGPU failed, using WebGL2", error);
		}
	}
	return createWebGl2(canvas, quality, onError);
}
