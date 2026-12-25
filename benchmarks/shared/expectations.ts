/** Expected draw calls and triangles: research document, section 6.1. */

import { BUILDING_TYPES, BUILDINGS, type BuildingType } from "./buildings";
import { type CameraState, sphereInView } from "./camera";
import { FIGURE_LEVELS, type FigureLevelName } from "./figure-mesh";
import type { BenchmarkParams } from "./params";
import { castsShadow } from "./scene-data";
import { TERRAIN } from "./terrain";

type LoadParams = Pick<
	BenchmarkParams,
	"n" | "scene" | "buildings" | "shadow" | "casters"
>;

const TRIANGLES_PER_BOX = 12;

/** Figures per level when all of them are in view, as in every image of the pan. */
export function levelCounts(
	params: Pick<BenchmarkParams, "n" | "scene">,
): Record<FigureLevelName, number> {
	const counts = { near: 0, mid: 0, far: 0 };
	let remaining: number = params.scene === "empty" ? 0 : params.n;
	for (const { name, limit } of FIGURE_LEVELS) {
		counts[name] = Math.min(limit, remaining);
		remaining -= counts[name];
	}
	return counts;
}

export interface ExpectedTriangles {
	/** Figures in the main pass, part of `main`. */
	figures: number;
	main: number;
	shadow: number;
	total: number;
}

/**
 * `visibleBuildings` only matters for single buildings. Instanced buildings are always drawn
 * completely.
 */
export function expectedTriangles(
	params: LoadParams,
	visibleBuildings: number = BUILDINGS.count,
): ExpectedTriangles {
	if (params.scene === "empty") {
		return { figures: 0, main: 0, shadow: 0, total: 0 };
	}
	const counts = levelCounts(params);
	const perBuilding = BUILDINGS.boxesPerType * TRIANGLES_PER_BOX;
	let figures = 0;
	let shadow = params.shadow === 0 ? 0 : BUILDINGS.count * perBuilding;
	for (const { name, segments, layers } of FIGURE_LEVELS) {
		const triangles = counts[name] * 15 * 2 * segments * (layers - 1);
		figures += triangles;
		if (castsShadow(name, params.shadow, params.casters)) shadow += triangles;
	}
	const buildings =
		params.buildings === "single" ? visibleBuildings : BUILDINGS.count;
	const main = figures + 2 * TERRAIN.cells ** 2 + buildings * perBuilding;
	return { figures, main, shadow, total: main + shadow };
}

export interface ExpectedDrawCalls {
	main: number;
	shadow: number;
	total: number;
}

/** Without the fullscreen draw Three.js needs for its output pass. */
export function expectedDrawCalls(
	params: LoadParams,
	visibleBuildings: number = BUILDINGS.count,
): ExpectedDrawCalls {
	if (params.scene === "empty") return { main: 0, shadow: 0, total: 0 };
	const counts = levelCounts(params);
	const single = params.buildings === "single";
	let main = 1 + (single ? visibleBuildings : BUILDING_TYPES.length);
	let shadow = 0;
	if (params.shadow > 0) {
		shadow = single ? BUILDINGS.count : BUILDING_TYPES.length;
	}
	for (const { name } of FIGURE_LEVELS) {
		if (counts[name] === 0) continue;
		main++;
		if (castsShadow(name, params.shadow, params.casters)) shadow++;
	}
	return { main, shadow, total: main + shadow };
}

/** Buildings whose bounding sphere touches the view of the current image. */
export function countVisibleBuildings(
	buildings: readonly BuildingType[],
	camera: CameraState,
): number {
	let visible = 0;
	for (const { count, matrices, boundingCenter, boundingRadius } of buildings) {
		for (let i = 0; i < count; i++) {
			const world = (axis: number): number =>
				(matrices[i * 16 + axis] as number) * boundingCenter[0] +
				(matrices[i * 16 + 4 + axis] as number) * boundingCenter[1] +
				(matrices[i * 16 + 8 + axis] as number) * boundingCenter[2] +
				(matrices[i * 16 + 12 + axis] as number);
			if (sphereInView(camera, world(0), world(1), world(2), boundingRadius)) {
				visible++;
			}
		}
	}
	return visible;
}
