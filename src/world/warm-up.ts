/** Draws hidden models once while loading: the graphics card prepares each on its first drawing. */

import { RESEARCH_BUILDINGS, type StandingKind, WORKS } from "../sim/protocol";
import { SIEGE_MODELS, type SiegeModelName } from "./siege-models";
import { WALL_MODELS, type WallModelName } from "./wall-models";

/** Buildings that no match begins with; their models are made and drawn while loading. */
export const WARM_BUILDINGS: readonly StandingKind[] = [
	"dairy",
	"well",
	"green",
	...WORKS,
	...RESEARCH_BUILDINGS,
];

/** No match begins with walls. */
export const WARM_WALLS: readonly WallModelName[] = WALL_MODELS;

/** Nor with siege gear. */
export const WARM_SIEGE: readonly SiegeModelName[] = SIEGE_MODELS;

export interface HiddenMesh {
	readonly hasThinInstances: boolean;
	thinInstanceCount: number;
	isEnabled(): boolean;
	setEnabled(value: boolean): void;
}

export async function drawHidden(
	meshes: readonly HiddenMesh[],
	draw: () => Promise<void>,
): Promise<void> {
	const hidden = meshes
		.filter((mesh) => !mesh.isEnabled())
		.map((mesh) => ({ mesh, count: mesh.thinInstanceCount }));
	for (const { mesh } of hidden) {
		mesh.setEnabled(true);
		if (mesh.hasThinInstances) mesh.thinInstanceCount = 1;
	}
	try {
		await draw();
	} finally {
		for (const { mesh, count } of hidden) {
			mesh.setEnabled(false);
			if (mesh.hasThinInstances) mesh.thinInstanceCount = count;
		}
	}
}
