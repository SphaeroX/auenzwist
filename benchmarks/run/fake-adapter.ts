/**
 * Stand-in for both engines, to try out the page, the probe and the driver. Only in the build
 * mode `fake`. It draws `n` large triangles, so that the GPU time grows with `n`.
 */

import type {
	ActiveProperties,
	AdapterOptions,
	EngineAdapter,
	EngineModule,
	GraphicsHandle,
	StartInfo,
} from "../shared/adapter";
import type { EngineName } from "../shared/params";
import { sceneMemory } from "../shared/scene-data";

const VERTICES = 3;

const WGSL = `
@vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
	return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}
@fragment fn fragment() -> @location(0) vec4f { return vec4f(0.2, 0.4, 0.1, 0.01); }
`;
const VERTEX_GLSL = `#version 300 es
void main() {
	gl_Position = vec4(float(gl_VertexID & 1) * 4.0 - 1.0, float(gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0);
}`;
const FRAGMENT_GLSL = `#version 300 es
precision mediump float;
out vec4 color;
void main() { color = vec4(0.2, 0.4, 0.1, 0.01); }`;

interface Backend {
	info: Pick<StartInfo, "gpu" | "isFallbackAdapter">;
	level: ActiveProperties["webgpuFeatureLevel"];
	handle: GraphicsHandle;
	draw(instances: number): void;
	destroy(): void;
}

async function startWebgpu(options: AdapterOptions): Promise<Backend> {
	const { canvas, params, onError } = options;
	const gpu = await navigator.gpu?.requestAdapter();
	if (!gpu) throw new Error("WebGPU is not available");
	const timestampQuery = params.timer && gpu.features.has("timestamp-query");
	const device = await gpu.requestDevice({
		requiredFeatures: timestampQuery ? ["timestamp-query"] : [],
	});
	device.addEventListener("uncapturederror", (event) => {
		onError(event.error.message);
	});
	const context = canvas.getContext("webgpu");
	if (!context) throw new Error("No WebGPU context");
	const format = navigator.gpu.getPreferredCanvasFormat();
	context.configure({ device, format });
	const module = device.createShaderModule({ code: WGSL });
	const pipeline = await device.createRenderPipelineAsync({
		layout: "auto",
		vertex: { module },
		fragment: {
			module,
			targets: [
				{
					format,
					blend: {
						color: { srcFactor: "src-alpha", dstFactor: "one-minus-src-alpha" },
						alpha: {},
					},
				},
			],
		},
	});
	const { vendor, architecture, device: name, description } = gpu.info;
	return {
		info: {
			gpu: [vendor, architecture, name, description].join(" ").trim(),
			isFallbackAdapter: gpu.info.isFallbackAdapter,
		},
		level: "core",
		handle: { path: "webgpu", device, timestampQuery },
		draw(instances) {
			const encoder = device.createCommandEncoder();
			const pass = encoder.beginRenderPass({
				colorAttachments: [
					{
						view: context.getCurrentTexture().createView(),
						loadOp: "clear",
						storeOp: "store",
					},
				],
			});
			pass.setPipeline(pipeline);
			if (instances > 0) pass.draw(VERTICES, instances);
			pass.end();
			device.queue.submit([encoder.finish()]);
		},
		destroy: () => device.destroy(),
	};
}

function startWebgl(options: AdapterOptions): Backend {
	const gl = options.canvas.getContext("webgl2", {
		antialias: false,
		powerPreference: "high-performance",
	});
	if (!gl) throw new Error("WebGL2 is not available");
	const program = gl.createProgram();
	for (const [type, source] of [
		[gl.VERTEX_SHADER, VERTEX_GLSL],
		[gl.FRAGMENT_SHADER, FRAGMENT_GLSL],
	] as const) {
		const shader = gl.createShader(type);
		if (!shader) throw new Error("No shader");
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		throw new Error(gl.getProgramInfoLog(program) ?? "Shader error");
	}
	const names = gl.getExtension("WEBGL_debug_renderer_info");
	return {
		info: {
			gpu: names ? gl.getParameter(names.UNMASKED_RENDERER_WEBGL) : "",
			isFallbackAdapter: null,
		},
		level: null,
		handle: { path: "webgl2", gl },
		draw(instances) {
			gl.clear(gl.COLOR_BUFFER_BIT);
			if (instances === 0) return;
			gl.useProgram(program);
			gl.enable(gl.BLEND);
			gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
			gl.drawArraysInstanced(gl.TRIANGLES, 0, VERTICES, instances);
		},
		destroy: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
	};
}

function createFakeAdapter(options: AdapterOptions): EngineAdapter {
	const { canvas, data, params } = options;
	let backend: Backend | null = null;
	const started = (): Backend => {
		if (!backend) throw new Error("Not started");
		return backend;
	};
	const instances = params.scene === "empty" ? 0 : params.n / 50;
	return {
		async start() {
			canvas.width = params.w;
			canvas.height = params.h;
			backend =
				params.path === "webgpu"
					? await startWebgpu(options)
					: startWebgl(options);
			return {
				...backend.info,
				active: {
					engineVersion: "fake",
					path: backend.handle.path,
					webgpuFeatureLevel: backend.level,
					output: params.output,
					width: canvas.width,
					height: canvas.height,
					msaa: params.msaa,
					shadowFilter: null,
					shadowSide: null,
					shadowBias: null,
					shaderDefines: null,
				},
			};
		},
		render: () => started().draw(instances),
		graphics: () => started().handle,
		drawCalls: () => ({
			main: 1,
			shadow: 0,
			output: 0,
			total: 1,
			triangles: instances,
		}),
		gpuMemory: () => sceneMemory(data),
		dispose() {
			backend?.destroy();
			backend = null;
		},
	};
}

export const createFakeModule = (engine: EngineName): EngineModule => ({
	engine,
	version: "fake",
	colorSpace: engine === "three" ? "linear" : "srgb",
	create: createFakeAdapter,
});
