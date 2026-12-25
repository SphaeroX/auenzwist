/**
 * Material of the 3D world: Babylon's StandardMaterial plus one shared texture array, house
 * colors and damage per instance. Shader code exists in GLSL (WebGL2) and WGSL (WebGPU).
 */

import { Constants } from "@babylonjs/core/Engines/constants";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import { RawTexture2DArray } from "@babylonjs/core/Materials/Textures/rawTexture2DArray";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Scene } from "@babylonjs/core/scene";
import { LAYERS, layerIndex } from "./surface-layers";

/**
 * What the per-instance value `tint` means besides the house color in rgb:
 * `tone` w is the brightness, `foliage` w the share of leaves that is left, `damage` w is the damage from 0 to 1, `rising` w is the height
 * up to which a building already stands, `ghost` rgb colors everything, `water` is a river.
 */
export type SurfaceMode =
	"tone" | "foliage" | "damage" | "rising" | "ghost" | "water";

const DEFINES: Record<SurfaceMode, string> = {
	tone: "SURFACE_TONE",
	foliage: "SURFACE_FOLIAGE",
	damage: "SURFACE_DAMAGE",
	rising: "SURFACE_RISING",
	ghost: "SURFACE_GHOST",
	water: "SURFACE_WATER",
};

const NOISE = layerIndex("water").toFixed(1);

const GLSL_VERTEX = {
	CUSTOM_VERTEX_DEFINITIONS: `
attribute vec4 detail;
varying vec4 vDetail;
#ifdef SURFACE_TINT
attribute vec4 tint;
varying vec4 vTint;
#endif
#ifdef SURFACE_RISING
varying float vRise;
#endif`,
	CUSTOM_VERTEX_MAIN_END: `
vDetail = detail;
#ifdef SURFACE_TINT
vTint = tint;
#endif
#ifdef SURFACE_RISING
vRise = position.y;
#endif`,
};

/**
 * The ground is read twice, turned by different angles, so that no grid shows on the meadow
 * where the picture repeats.
 */
const GLSL_FRAGMENT = {
	CUSTOM_FRAGMENT_DEFINITIONS: `
uniform highp sampler2DArray surfaceSampler;
varying vec4 vDetail;
#ifdef SURFACE_TINT
varying vec4 vTint;
#endif
#ifdef SURFACE_RISING
varying float vRise;
#endif
#ifdef SURFACE_GROUND
uniform sampler2D wearSampler;
#endif`,
	CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
#ifdef SURFACE_WATER
vec3 wave1 = texture(surfaceSampler, vec3(vDetail.xy + vec2(-surfaceTime * 0.05, 0.0), ${NOISE})).rgb;
vec3 wave2 = texture(surfaceSampler, vec3(vDetail.xy * vec2(0.37, 0.61) + vec2(-surfaceTime * 0.031, 0.37), ${NOISE})).rgb;
float waterDepth = vDetail.z;
float streak = wave1.r * 0.55 + wave2.g * 0.45;
float glint = smoothstep(0.6, 0.76, wave1.g * 0.5 + wave2.r * 0.5);
baseColor.rgb = mix(vec3(0.165, 0.25, 0.28), vec3(0.2, 0.29, 0.32), smoothstep(0.25, 0.75, streak));
baseColor.rgb += vec3(0.2, 0.23, 0.23) * glint * 0.3;
baseColor.rgb = mix(vec3(0.34, 0.4, 0.34), baseColor.rgb, smoothstep(0.05, 1.15, waterDepth));
float foam = smoothstep(0.16, 0.0, waterDepth + (wave1.b - 0.5) * 0.22);
baseColor.rgb = mix(baseColor.rgb, vec3(0.78, 0.8, 0.74), foam * 0.4);
alpha *= mix(0.3, 0.97, smoothstep(0.0, 0.8, waterDepth)) * smoothstep(-0.12, 0.03, waterDepth);
#else
#ifdef SURFACE_GROUND
vec2 surfaceAt = mat2(0.92, 0.39, -0.39, 0.92) * vDetail.xy;
#else
vec2 surfaceAt = vDetail.xy;
#endif
vec3 surfaceColor = texture(surfaceSampler, vec3(surfaceAt, floor(vDetail.z + 0.5))).rgb;
#ifdef SURFACE_RISING
if (vRise > vTint.w) discard;
#endif
#ifdef SURFACE_FOLIAGE
if (surfaceColor.b < surfaceColor.g * 0.5) discard;
#ifdef SURFACE_TINT
if (vTint.w < 0.99 && vDetail.w > 0.5 && textureLod(surfaceSampler, vec3(vDetail.xy * 0.27, ${NOISE}), 2.0).b > 0.08 + 0.74 * vTint.w) discard;
#endif
surfaceColor.b = mix(surfaceColor.b, surfaceColor.g, vDetail.w);
#endif
#ifdef SURFACE_TINT
baseColor.rgb *= mix(vec3(1.0), vTint.rgb, vDetail.w);
#endif
#ifdef SURFACE_GROUND
float surfaceFine = texture(surfaceSampler, vec3(mat2(1.83, 1.39, -1.39, 1.83) * vDetail.xy, floor(vDetail.z + 0.5))).g;
float trodden = texture(wearSampler, (vPositionW.xz - surfaceArea.xy) * surfaceArea.zw).r;
trodden = smoothstep(0.3, 0.62, trodden + (surfaceColor.g * surfaceFine - 0.72) * 1.3 * step(0.02, trodden));
baseColor.rgb = mix(baseColor.rgb, vec3(0.69, 0.6, 0.44), trodden * 0.78);
baseColor.rgb *= surfaceColor * (0.52 + 0.74 * surfaceFine);
#else
baseColor.rgb *= surfaceColor;
#endif
#if defined(SURFACE_TONE) && defined(SURFACE_TINT)
baseColor.rgb *= vTint.w;
#endif
#ifdef SURFACE_DAMAGE
float ruin = texture(surfaceSampler, vec3(vDetail.xy * 0.31 + vPositionW.xz * 0.02, ${NOISE})).b;
float burnt = (1.0 - smoothstep(-0.25, 0.45, ruin - vTint.w * 0.62)) * step(0.01, vTint.w);
baseColor.rgb = mix(baseColor.rgb, vec3(0.1, 0.085, 0.075) * (0.6 + ruin), burnt * 0.72);
#endif
#ifdef SURFACE_GHOST
baseColor.rgb = mix(baseColor.rgb, vTint.rgb, 0.45);
#endif
#endif`,
};

/** Same code in WGSL. Texture reads stay outside of branches, as WGSL demands. */
const WGSL_VERTEX = {
	CUSTOM_VERTEX_DEFINITIONS: `
attribute detail: vec4f;
varying vDetail: vec4f;
#ifdef SURFACE_TINT
attribute tint: vec4f;
varying vTint: vec4f;
#endif
#ifdef SURFACE_RISING
varying vRise: f32;
#endif`,
	CUSTOM_VERTEX_MAIN_END: `
vertexOutputs.vDetail = vertexInputs.detail;
#ifdef SURFACE_TINT
vertexOutputs.vTint = vertexInputs.tint;
#endif
#ifdef SURFACE_RISING
vertexOutputs.vRise = vertexInputs.position.y;
#endif`,
};

const WGSL_FRAGMENT = {
	CUSTOM_FRAGMENT_DEFINITIONS: `
var surfaceSamplerSampler: sampler;
var surfaceSampler: texture_2d_array<f32>;
varying vDetail: vec4f;
#ifdef SURFACE_TINT
varying vTint: vec4f;
#endif
#ifdef SURFACE_RISING
varying vRise: f32;
#endif
#ifdef SURFACE_GROUND
var wearSamplerSampler: sampler;
var wearSampler: texture_2d<f32>;
#endif`,
	CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
#ifdef SURFACE_WATER
var wave1: vec3f = textureSample(surfaceSampler, surfaceSamplerSampler, fragmentInputs.vDetail.xy + vec2f(-uniforms.surfaceTime * 0.05, 0.0), ${NOISE.replace(".0", "")}).rgb;
var wave2: vec3f = textureSample(surfaceSampler, surfaceSamplerSampler, fragmentInputs.vDetail.xy * vec2f(0.37, 0.61) + vec2f(-uniforms.surfaceTime * 0.031, 0.37), ${NOISE.replace(".0", "")}).rgb;
var waterDepth: f32 = fragmentInputs.vDetail.z;
var streak: f32 = wave1.r * 0.55 + wave2.g * 0.45;
var glint: f32 = smoothstep(0.6, 0.76, wave1.g * 0.5 + wave2.r * 0.5);
var river: vec3f = mix(vec3f(0.165, 0.25, 0.28), vec3f(0.2, 0.29, 0.32), smoothstep(0.25, 0.75, streak));
river += vec3f(0.2, 0.23, 0.23) * glint * 0.3;
river = mix(vec3f(0.34, 0.4, 0.34), river, smoothstep(0.05, 1.15, waterDepth));
var foam: f32 = 1.0 - smoothstep(0.0, 0.16, waterDepth + (wave1.b - 0.5) * 0.22);
river = mix(river, vec3f(0.78, 0.8, 0.74), foam * 0.4);
baseColor = vec4f(river, baseColor.a);
alpha *= mix(0.3, 0.97, smoothstep(0.0, 0.8, waterDepth)) * smoothstep(-0.12, 0.03, waterDepth);
#else
#ifdef SURFACE_GROUND
var surfaceAt: vec2f = mat2x2f(0.92, 0.39, -0.39, 0.92) * fragmentInputs.vDetail.xy;
#else
var surfaceAt: vec2f = fragmentInputs.vDetail.xy;
#endif
var surfaceColor: vec3f = textureSample(surfaceSampler, surfaceSamplerSampler, surfaceAt, i32(floor(fragmentInputs.vDetail.z + 0.5))).rgb;
#ifdef SURFACE_DAMAGE
var ruin: f32 = textureSample(surfaceSampler, surfaceSamplerSampler, fragmentInputs.vDetail.xy * 0.31 + fragmentInputs.vPositionW.xz * 0.02, ${NOISE.replace(".0", "")}).b;
#endif
#ifdef SURFACE_RISING
if (fragmentInputs.vRise > fragmentInputs.vTint.w) { discard; }
#endif
#ifdef SURFACE_FOLIAGE
if (surfaceColor.b < surfaceColor.g * 0.5) { discard; }
#ifdef SURFACE_TINT
if (fragmentInputs.vTint.w < 0.99 && fragmentInputs.vDetail.w > 0.5 && textureSampleLevel(surfaceSampler, surfaceSamplerSampler, fragmentInputs.vDetail.xy * 0.27, ${NOISE.replace(".0", "")}, 2.0).b > 0.08 + 0.74 * fragmentInputs.vTint.w) { discard; }
#endif
surfaceColor.b = mix(surfaceColor.b, surfaceColor.g, fragmentInputs.vDetail.w);
#endif
#ifdef SURFACE_TINT
baseColor = vec4f(baseColor.rgb * mix(vec3f(1.0), fragmentInputs.vTint.rgb, fragmentInputs.vDetail.w), baseColor.a);
#endif
#ifdef SURFACE_GROUND
var surfaceFine: f32 = textureSample(surfaceSampler, surfaceSamplerSampler, mat2x2f(1.83, 1.39, -1.39, 1.83) * fragmentInputs.vDetail.xy, i32(floor(fragmentInputs.vDetail.z + 0.5))).g;
var trodden: f32 = textureSample(wearSampler, wearSamplerSampler, (fragmentInputs.vPositionW.xz - uniforms.surfaceArea.xy) * uniforms.surfaceArea.zw).r;
trodden = smoothstep(0.3, 0.62, trodden + (surfaceColor.g * surfaceFine - 0.72) * 1.3 * step(0.02, trodden));
baseColor = vec4f(mix(baseColor.rgb, vec3f(0.69, 0.6, 0.44), trodden * 0.78), baseColor.a);
baseColor = vec4f(baseColor.rgb * surfaceColor * (0.52 + 0.74 * surfaceFine), baseColor.a);
#else
baseColor = vec4f(baseColor.rgb * surfaceColor, baseColor.a);
#endif
#if defined(SURFACE_TONE) && defined(SURFACE_TINT)
baseColor = vec4f(baseColor.rgb * fragmentInputs.vTint.w, baseColor.a);
#endif
#ifdef SURFACE_DAMAGE
var burnt: f32 = (1.0 - smoothstep(-0.25, 0.45, ruin - fragmentInputs.vTint.w * 0.62)) * step(0.01, fragmentInputs.vTint.w);
baseColor = vec4f(mix(baseColor.rgb, vec3f(0.1, 0.085, 0.075) * (0.6 + ruin), burnt * 0.72), baseColor.a);
#endif
#ifdef SURFACE_GHOST
baseColor = vec4f(mix(baseColor.rgb, fragmentInputs.vTint.rgb, 0.45), baseColor.a);
#endif
#endif`,
};

/** Creates the shared pictures. Lives as long as the scene. */
export function createSurfaceTexture(
	scene: Scene,
	size: number,
	/** From `layerSteps`. */
	pixels: Uint8Array,
): RawTexture2DArray {
	const texture = new RawTexture2DArray(
		pixels,
		size,
		size,
		LAYERS.length,
		Constants.TEXTUREFORMAT_RGBA,
		scene,
		true,
		false,
		Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
	);
	texture.wrapU = Constants.TEXTURE_WRAP_ADDRESSMODE;
	texture.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE;
	texture.anisotropicFilteringLevel = 4;
	return texture;
}

export class SurfacePlugin extends MaterialPluginBase {
	/** Seconds, moves the water. */
	time = 0;
	/** Trodden ground, only for the mode `ground`: picture and its place, see `wearArea`. */
	wear: {
		texture: BaseTexture;
		area: [number, number, number, number];
	} | null = null;

	constructor(
		material: StandardMaterial,
		private readonly texture: RawTexture2DArray,
		private readonly mode: SurfaceMode | "ground",
	) {
		super(
			material,
			"Surface",
			200,
			{
				SURFACE_TINT: false,
				SURFACE_TONE: false,
				SURFACE_FOLIAGE: false,
				SURFACE_DAMAGE: false,
				SURFACE_RISING: false,
				SURFACE_GHOST: false,
				SURFACE_WATER: false,
				SURFACE_GROUND: false,
			},
			true,
			true,
		);
	}

	override isCompatible(): boolean {
		return true;
	}

	override getClassName(): string {
		return "SurfacePlugin";
	}

	override prepareDefinesBeforeAttributes(
		defines: MaterialDefines,
		_scene: Scene,
		mesh: AbstractMesh,
	): void {
		const flags = defines as unknown as Record<string, boolean>;
		flags.SURFACE_TINT = mesh.isVerticesDataPresent("tint");
		if (this.mode === "ground") flags.SURFACE_GROUND = true;
		else flags[DEFINES[this.mode]] = true;
	}

	override getAttributes(
		attributes: string[],
		_scene: Scene,
		mesh: AbstractMesh,
	): void {
		attributes.push("detail");
		if (mesh.isVerticesDataPresent("tint")) attributes.push("tint");
	}

	override getSamplers(samplers: string[]): void {
		samplers.push("surfaceSampler");
		if (this.mode === "ground") samplers.push("wearSampler");
	}

	override getUniforms() {
		return {
			ubo: [
				{ name: "surfaceArea", size: 4, type: "vec4" },
				{ name: "surfaceTime", size: 1, type: "float" },
			],
		};
	}

	override isReadyForSubMesh(): boolean {
		return this.texture.isReady();
	}

	override bindForSubMesh(uniforms: UniformBuffer): void {
		uniforms.updateFloat("surfaceTime", this.time);
		uniforms.setTexture("surfaceSampler", this.texture);
		if (this.wear) {
			uniforms.updateFloat4("surfaceArea", ...this.wear.area);
			uniforms.setTexture("wearSampler", this.wear.texture);
		}
	}

	override getCustomCode(
		shaderType: string,
		language = ShaderLanguage.GLSL,
	): Record<string, string> {
		const vertex = shaderType === "vertex";
		if (language === ShaderLanguage.WGSL) {
			return vertex ? WGSL_VERTEX : WGSL_FRAGMENT;
		}
		return vertex ? GLSL_VERTEX : GLSL_FRAGMENT;
	}
}

/** Matt material for counter-clockwise triangles. */
export function createMattMaterial(
	name: string,
	scene: Scene,
): StandardMaterial {
	const material = new StandardMaterial(name, scene);
	material.specularColor = Color3.Black();
	material.maxSimultaneousLights = 2;
	material.sideOrientation = Constants.MATERIAL_CounterClockWiseSideOrientation;
	return material;
}

export function createSurfaceMaterial(
	name: string,
	scene: Scene,
	texture: RawTexture2DArray,
	mode: SurfaceMode | "ground",
): { material: StandardMaterial; plugin: SurfacePlugin } {
	const material = createMattMaterial(name, scene);
	return { material, plugin: new SurfacePlugin(material, texture, mode) };
}
