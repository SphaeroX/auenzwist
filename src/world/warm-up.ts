/** Draws hidden models once while loading: the graphics card prepares each on its first drawing. */

import type { BuildingKind } from "../sim/protocol";

/** Buildings that no match begins with; their models are made and drawn while loading. */
export const WARM_BUILDINGS: readonly BuildingKind[] = [
	"dairy",
	"well",
	"green",
];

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
