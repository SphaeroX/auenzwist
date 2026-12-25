import { Engine } from "@babylonjs/core/Engines/engine";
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
import { createGraphics, type GraphicsContext } from "./engine";
import { type BabylonScene, createScene, uploadFrame } from "./scene";

const NEAREST = 1;

class BabylonAdapter implements EngineAdapter {
	private context: GraphicsContext | null = null;
	private content: BabylonScene | null = null;
	private disposed = false;
	private shadowCalls = 0;
	private reject: (error: Error) => void = () => {};

	constructor(private readonly options: AdapterOptions) {}

	/** Errors outside a call: reported to the driver, and they end a running start. */
	private readonly report = (message: string): void => {
		if (this.disposed) return;
		this.options.onError(message);
		this.reject(new Error(message));
	};

	async start(): Promise<StartInfo> {
		const failure = new Promise<never>((_, reject) => {
			this.reject = reject;
		});
		failure.catch(() => {});
		return Promise.race([this.build(), failure]);
	}

	private async build(): Promise<StartInfo> {
		const { canvas, data, params } = this.options;
		const context = await createGraphics(canvas, params, this.report);
		if (this.disposed) {
			context.engine.dispose();
			throw new Error("Disposed while starting");
		}
		this.context = context;
		const { engine } = context;
		if (context.isFallbackAdapter) throw new Error("Fallback GPU adapter");
		engine.onEffectErrorObservable.add(({ errors }) => {
			this.report(`Shader: ${errors}`);
		});
		const content = createScene(engine, data, params);
		this.content = content;
		const shadowMap = content.shadows?.getShadowMap();
		if (shadowMap) {
			let before = 0;
			shadowMap.onBeforeRenderObservable.add(() => {
				before = engine._drawCalls.current;
			});
			shadowMap.onAfterRenderObservable.add(() => {
				this.shadowCalls = engine._drawCalls.current - before;
			});
		}
		await content.scene.whenReadyAsync(true);
		// Same end of the start as in the other engine: one image is drawn and finished.
		this.render(data.frame.image);
		if (context.graphics.path === "webgpu") {
			await context.graphics.device.queue.onSubmittedWorkDone();
		} else {
			context.graphics.gl.finish();
		}
		const active = this.active(context, content);
		return {
			active,
			gpu: context.gpu,
			isFallbackAdapter: context.isFallbackAdapter,
		};
	}

	private active(
		{ engine, graphics, featureLevel, samples }: GraphicsContext,
		{ camera, figures, shadows }: BabylonScene,
	): ActiveProperties {
		// Babylon keeps one effect per render pass; the camera has its own.
		const levelDefines = figures.map(({ mesh }) =>
			(
				mesh.subMeshes[0]?._getDrawWrapper(camera.renderPassId)?.effect
					?.defines ?? ""
			)
				.split("\n")
				.map((line) => line.replace(/^#define /, "").trim())
				.filter(Boolean),
		);
		// Both would change the work of the shader without any visible error.
		for (const [index, defines] of levelDefines.entries()) {
			const influences = this.options.data.figures[index]?.mesh.influences;
			if (!defines.includes(`NUM_BONE_INFLUENCERS ${influences}`)) {
				throw new Error(`Figure level ${index}: wrong bone influences`);
			}
			if (defines.includes("SPECULARTERM")) throw new Error("Specular is on");
		}
		const sampling = shadows?.getShadowMap()?.depthStencilTexture?.samplingMode;
		return {
			engineVersion: Engine.Version,
			path: graphics.path,
			webgpuFeatureLevel: featureLevel,
			output: "srgb",
			width: engine.getRenderWidth(),
			height: engine.getRenderHeight(),
			msaa: samples,
			shadowFilter: shadows
				? sampling === NEAREST
					? "nearest"
					: "bilinear"
				: null,
			// Not `forceBackFacesOnly`: it has no effect on counter-clockwise triangles.
			shadowSide: shadows
				? figures[0]?.mesh.material?.cullBackFaces
					? "front"
					: "back"
				: null,
			shadowBias: shadows ? shadows.bias / 2 : null,
			shaderDefines: levelDefines[0] ?? null,
		};
	}

	render(_image: number): void {
		const { context, content } = this;
		if (!context || !content) throw new Error("Not started");
		const { engine } = context;
		engine._drawCalls.fetchNewFrame();
		engine.beginFrame();
		uploadFrame(content, this.options.data);
		content.scene.render(true, true);
		engine.endFrame();
	}

	graphics(): GraphicsHandle {
		if (!this.context) throw new Error("Not started");
		return this.context.graphics;
	}

	drawCalls(): DrawCallCounts {
		if (!this.context || !this.content) throw new Error("Not started");
		const total = this.context.engine._drawCalls.current;
		return {
			main: total - this.shadowCalls,
			shadow: this.shadowCalls,
			output: 0,
			total,
			triangles: this.content.scene.getActiveIndices() / 3,
		};
	}

	gpuMemory(): MemoryEntry[] {
		const { context, content } = this;
		if (!context || !content) throw new Error("Not started");
		const { data, params } = this.options;
		const { w, h, shadow } = params;
		const { samples, engine } = context;
		// Single buildings keep their matrix in the uniform buffer of the mesh.
		const entries =
			params.scene === "empty"
				? []
				: sceneMemory(data).filter(
						({ name }) =>
							params.buildings !== "single" || name !== "building matrices",
					);
		entries.push(
			{
				name: "uniform buffers",
				kind: "buffer",
				bytes: engine._uniformBuffers.reduce(
					(sum, buffer) => sum + buffer.getData().byteLength,
					0,
				),
			},
			{ name: "canvas color", kind: "texture", bytes: textureBytes(w, h, 4) },
			{
				name: "canvas depth",
				kind: "texture",
				bytes: textureBytes(w, h, 4, samples),
			},
		);
		if (samples > 1) {
			entries.push({
				name: "canvas color multisampled",
				kind: "texture",
				bytes: textureBytes(w, h, 4, samples),
			});
		}
		if (content.shadows) {
			entries.push(
				{
					name: "shadow depth",
					kind: "texture",
					bytes: textureBytes(shadow, shadow, 4),
				},
				{
					// Half float RGBA. Babylon always creates it, although nothing reads it.
					name: "shadow color",
					kind: "texture",
					bytes: textureBytes(shadow, shadow, 8),
				},
			);
		}
		return entries;
	}

	dispose(): void {
		if (this.disposed) return;
		this.disposed = true;
		this.content?.scene.dispose();
		this.context?.engine.dispose();
		this.content = null;
		this.context = null;
	}
}

export const engineModule: EngineModule = {
	engine: "babylon",
	version: Engine.Version,
	colorSpace: "srgb",
	create: (options) => new BabylonAdapter(options),
};
