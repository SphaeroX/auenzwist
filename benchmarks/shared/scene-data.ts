/** Everything the engine adapters upload. No engine imports, numbers only. */

import { type BuildingType, createBuildings } from "./buildings";
import { createCamera } from "./camera";
import type { ColorSpace, Rgb } from "./color";
import {
	createFigureMesh,
	FIGURE_LEVELS,
	type FigureLevelName,
} from "./figure-mesh";
import { createFrameState, type FrameState } from "./frame-state";
import { clearColor, createLight, type SceneLight } from "./light";
import type { MemoryEntry } from "./memory";
import type { SkinnedMesh, StaticMesh } from "./mesh";
import type { BenchmarkParams, CasterMode } from "./params";
import { createPlacement } from "./placement";
import { type BoneTexture, createBoneTexture } from "./skeleton";
import { createTerrain } from "./terrain";

export interface FigureLevelData {
	name: FigureLevelName;
	mesh: SkinnedMesh;
	/** Already considers the shadow and caster parameters. */
	castsShadow: boolean;
}

export interface SceneData {
	/** Space of all colors in this object, lights and clear color included. */
	colorSpace: ColorSpace;
	/** Near, mid, far, in the order of `frame.levels`. */
	figures: readonly FigureLevelData[];
	boneTexture: BoneTexture;
	/** Receives shadows, casts none. */
	terrain: StaticMesh;
	/** Cast and receive shadows. */
	buildings: readonly BuildingType[];
	light: SceneLight;
	clearColor: Rgb;
	/** Camera and instances of the current image. */
	frame: FrameState;
}

export function castsShadow(
	level: FigureLevelName,
	shadow: number,
	casters: CasterMode,
): boolean {
	if (shadow === 0 || level === "far") return false;
	return level === "near" || casters === "near-mid";
}

export function createSceneData(
	params: BenchmarkParams,
	colorSpace: ColorSpace,
): SceneData {
	return {
		colorSpace,
		figures: FIGURE_LEVELS.map(({ name }) => ({
			name,
			mesh: createFigureMesh(name, colorSpace),
			castsShadow: castsShadow(name, params.shadow, params.casters),
		})),
		boneTexture: createBoneTexture(),
		terrain: createTerrain(colorSpace),
		buildings: createBuildings(colorSpace),
		light: createLight(colorSpace),
		clearColor: clearColor(colorSpace),
		frame: createFrameState({
			placement: createPlacement(params.n),
			camera: createCamera(params.w / params.h),
			space: colorSpace,
		}),
	};
}

function meshBytes(mesh: StaticMesh | SkinnedMesh): number {
	let bytes =
		mesh.positions.byteLength +
		mesh.normals.byteLength +
		mesh.colors.byteLength +
		mesh.indices.byteLength;
	if ("boneIndices" in mesh) {
		bytes += mesh.boneIndices.byteLength + mesh.boneWeights.byteLength;
	}
	return bytes;
}

/**
 * GPU memory of the shared arrays if every array is uploaded once and unchanged. Adapters
 * start from this list and add render targets, uniform buffers and engine extras.
 */
export function sceneMemory(data: SceneData): MemoryEntry[] {
	const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0);
	return [
		{
			name: "bone texture",
			kind: "texture",
			bytes: data.boneTexture.data.byteLength,
		},
		{ name: "terrain", kind: "buffer", bytes: meshBytes(data.terrain) },
		...data.figures.map(
			({ name, mesh }): MemoryEntry => ({
				name: `figure mesh ${name}`,
				kind: "buffer",
				bytes: meshBytes(mesh),
			}),
		),
		{
			name: "building meshes",
			kind: "buffer",
			bytes: sum(data.buildings.map(({ mesh }) => meshBytes(mesh))),
		},
		{
			name: "building matrices",
			kind: "buffer",
			bytes: sum(data.buildings.map(({ matrices }) => matrices.byteLength)),
		},
		{
			name: "figure instances",
			kind: "buffer",
			bytes: sum(
				data.frame.levels.map(
					(level) =>
						level.matrices.byteLength +
						level.animation.byteLength +
						level.colors.byteLength,
				),
			),
		},
	];
}
