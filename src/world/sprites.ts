/** Flat signs: on the ground, in the air and above everything. One draw call per layer. */

import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Constants } from "@babylonjs/core/Engines/constants";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { Houses } from "../sim/protocol";
import { Batch } from "./batch";
import { drawAtlas, SPRITES, type SpriteName } from "./sprite-atlas";

const GLSL = {
	vertexSource: `precision highp float;
attribute vec3 position;
attribute vec4 world0; attribute vec4 world1; attribute vec4 world2; attribute vec4 world3;
attribute vec4 rect;
attribute vec4 tint;
uniform mat4 viewProjection;
uniform float time;
varying vec2 vUV;
varying vec4 vTint;
void main(void) {
	vec4 place = mat4(world0, world1, world2, world3) * vec4(position.xy, 0.0, 1.0);
	float shade = 1.0;
#ifdef WAVES
	float along = position.x + 0.5;
	float swing = time * 4.2 - along * 6.5 + world3.x * 0.7;
	place.xyz += world2.xyz * sin(swing) * along * 0.16;
	place.y -= along * along * 0.12 * length(world1.xyz);
	shade = 0.9 + 0.22 * cos(swing) * along;
#endif
	gl_Position = viewProjection * place;
	vUV = mix(rect.xy, rect.zw, position.xy + 0.5);
	vTint = vec4(tint.rgb * shade, tint.a);
}`,
	fragmentSource: `precision highp float;
uniform sampler2D atlas;
varying vec2 vUV;
varying vec4 vTint;
void main(void) {
	vec4 color = texture2D(atlas, vUV);
	gl_FragColor = vec4(color.rgb * vTint.rgb, color.a) * vTint.a;
}`,
};

const WGSL = {
	vertexSource: `attribute position: vec3f;
attribute world0: vec4f; attribute world1: vec4f; attribute world2: vec4f; attribute world3: vec4f;
attribute rect: vec4f;
attribute tint: vec4f;
uniform viewProjection: mat4x4f;
uniform time: f32;
varying vUV: vec2f;
varying vTint: vec4f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
	var place: vec4f = mat4x4f(vertexInputs.world0, vertexInputs.world1, vertexInputs.world2, vertexInputs.world3) * vec4f(vertexInputs.position.xy, 0.0, 1.0);
	var shade: f32 = 1.0;
#ifdef WAVES
	let along: f32 = vertexInputs.position.x + 0.5;
	let swing: f32 = uniforms.time * 4.2 - along * 6.5 + vertexInputs.world3.x * 0.7;
	place = vec4f(place.xyz + vertexInputs.world2.xyz * sin(swing) * along * 0.16, 1.0);
	place.y -= along * along * 0.12 * length(vertexInputs.world1.xyz);
	shade = 0.9 + 0.22 * cos(swing) * along;
#endif
	vertexOutputs.position = uniforms.viewProjection * place;
	vertexOutputs.vUV = mix(vertexInputs.rect.xy, vertexInputs.rect.zw, vertexInputs.position.xy + 0.5);
	vertexOutputs.vTint = vec4f(vertexInputs.tint.rgb * shade, vertexInputs.tint.a);
}`,
	fragmentSource: `var atlasSampler: sampler;
var atlas: texture_2d<f32>;
varying vUV: vec2f;
varying vTint: vec4f;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
	let color: vec4f = textureSample(atlas, atlasSampler, fragmentInputs.vUV);
	fragmentOutputs.color = vec4f(color.rgb * fragmentInputs.vTint.rgb, color.a) * fragmentInputs.vTint.a;
}`,
};

type Axis = ArrayLike<number>;

export class SpriteLayer {
	private readonly batch: Batch<"rect" | "tint">;
	private readonly material: ShaderMaterial;

	constructor(
		name: string,
		atlas: RawTexture,
		scene: Scene,
		/** Later layers cover earlier ones. */
		order: number,
		options: { overlay?: boolean; waves?: boolean; offset?: number },
	) {
		const webGpu = scene.getEngine().isWebGPU;
		this.material = new ShaderMaterial(name, scene, webGpu ? WGSL : GLSL, {
			attributes: ["position", "rect", "tint"],
			uniforms: ["viewProjection", "time"],
			samplers: ["atlas"],
			defines: options.waves ? ["#define WAVES"] : [],
			needAlphaBlending: !options.waves,
			shaderLanguage: webGpu ? ShaderLanguage.WGSL : ShaderLanguage.GLSL,
		});
		this.material.setTexture("atlas", atlas);
		this.material.setFloat("time", 0);
		this.material.backFaceCulling = false;
		this.material.alphaMode = Constants.ALPHA_PREMULTIPLIED;
		// Draws marks before the ground they lie on.
		this.material.zOffset = options.offset ?? 0;
		this.material.zOffsetUnits = options.offset ?? 0;
		if (options.overlay) this.material.depthFunction = Constants.ALWAYS;

		const mesh = new Mesh(name, scene);
		mesh.doNotSyncBoundingInfo = true;
		mesh.alwaysSelectAsActiveMesh = true;
		mesh.isPickable = false;
		mesh.alphaIndex = order;
		const steps = options.waves ? 8 : 1;
		const positions: number[] = [];
		const indices: number[] = [];
		for (let i = 0; i <= steps; i++) {
			positions.push(i / steps - 0.5, -0.5, 0, i / steps - 0.5, 0.5, 0);
			if (i === steps) break;
			const a = i * 2;
			indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
		}
		mesh.setVerticesData(VertexBuffer.PositionKind, positions);
		mesh.setIndices(indices);
		mesh.material = this.material;
		this.batch = new Batch(mesh, { rect: 4, tint: 4 }, 64);
	}

	begin(time: number): void {
		this.batch.list.begin();
		this.material.setFloat("time", time);
	}

	/** `right` and `up` are the edges in metres, `depth` the direction in which cloth waves. */
	add(
		sprite: SpriteName,
		x: number,
		y: number,
		z: number,
		right: Axis,
		width: number,
		up: Axis,
		height: number,
		red: number,
		green: number,
		blue: number,
		alpha: number,
		depth?: Axis,
	): void {
		const { list } = this.batch;
		const slot = list.add();
		const { matrix, rect, tint } = list.data;
		const m = slot * 16;
		for (let axis = 0; axis < 3; axis++) {
			matrix[m + axis] = (right[axis] as number) * width;
			matrix[m + 4 + axis] = (up[axis] as number) * height;
			matrix[m + 8 + axis] = depth ? (depth[axis] as number) : 0;
		}
		matrix[m + 3] = matrix[m + 7] = matrix[m + 11] = 0;
		matrix[m + 12] = x;
		matrix[m + 13] = y;
		matrix[m + 14] = z;
		matrix[m + 15] = 1;
		const place = SPRITES[sprite];
		for (let i = 0; i < 4; i++) rect[slot * 4 + i] = place[i] as number;
		tint[slot * 4] = red;
		tint[slot * 4 + 1] = green;
		tint[slot * 4 + 2] = blue;
		tint[slot * 4 + 3] = alpha;
	}

	upload(): void {
		this.batch.upload();
	}
}

export interface SpriteLayers {
	/** On the ground, behind walls. */
	ground: SpriteLayer;
	flags: SpriteLayer;
	/** Smoke and flames. */
	air: SpriteLayer;
	/** Above everything. */
	overlay: SpriteLayer;
}

export async function createSprites(
	scene: Scene,
	houses: Houses,
): Promise<SpriteLayers> {
	const { width, height, pixels } = await drawAtlas(houses);
	const atlas = RawTexture.CreateRGBATexture(
		pixels,
		width,
		height,
		scene,
		true,
		false,
		Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
	);
	atlas.anisotropicFilteringLevel = 4;
	return {
		ground: new SpriteLayer("marks", atlas, scene, 2, { offset: -2 }),
		flags: new SpriteLayer("flags", atlas, scene, 0, { waves: true }),
		air: new SpriteLayer("air", atlas, scene, 3, {}),
		overlay: new SpriteLayer("signs", atlas, scene, 4, { overlay: true }),
	};
}
