/** Finished moats of both houses in the scene. What is still dug shows `line-view.ts`. */

import { Material } from "@babylonjs/core/Materials/material";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { RawTexture2DArray } from "@babylonjs/core/Materials/Textures/rawTexture2DArray";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { METERS_PER_TILE, type Stretch, type Tile } from "../sim/protocol";
import { Batch, createMesh } from "./batch";
import { type Eye, sphereInView } from "./camera-rig";
import type { Ground } from "./ground";
import { writePlacement } from "./instance-list";
import { type MoatPiece, moatPieces, type Reed, reedsOf } from "./moat-mesh";
import { REED } from "./nature";
import { reedModel } from "./nature-models";
import type { QualitySettings } from "./quality";
import { createSurfaceMaterial } from "./surface-material";

/** From here on nobody sees reeds, in metres. */
const REEDS_TO = 200;
/** Standing water moves more slowly than the river. */
const CALM = 0.3;

export interface MoatView {
	/** Tiles of all moats, also of those that are being dug, changed. */
	watch(moats: readonly Stretch[], tick: number): boolean;
	readonly tiles: readonly Tile[];
	update(eye: Eye, seconds: number, isStill: boolean): void;
}

export function createMoatView(
	scene: Scene,
	ground: Ground,
	surfaces: RawTexture2DArray,
	matt: StandardMaterial,
	{ fineDetail }: QualitySettings,
): MoatView {
	const water = createSurfaceMaterial("moat", scene, surfaces, "water");
	water.material.transparencyMode = Material.MATERIAL_ALPHABLEND;
	const foliage = createSurfaceMaterial(
		"moat reeds",
		scene,
		surfaces,
		"foliage",
	).material;
	foliage.backFaceCulling = false;
	const reedMesh = createMesh("moat reed", reedModel(), foliage, scene);
	reedMesh.receiveShadows = true;
	const reeds = new Batch(reedMesh, { tint: 4 }, 32);
	const heightAt = (x: number, y: number) => ground.heightAt(x, y);

	interface Shown {
		piece: MoatPiece;
		meshes: Mesh[];
	}
	const create = (piece: MoatPiece): Shown => {
		const bank = createMesh("moat bank", piece.bank, matt, scene);
		const surface = createMesh(
			"moat water",
			piece.water,
			water.material,
			scene,
		);
		surface.alphaIndex = 1;
		const meshes = [bank, surface];
		for (const mesh of meshes) {
			mesh.receiveShadows = true;
			mesh.setEnabled(false);
		}
		return { piece, meshes };
	};
	// No match begins with a moat: this one is drawn once while loading.
	for (const piece of moatPieces([{ x: 1, y: 1 }], heightAt)) create(piece);

	let shown: Shown[] = [];
	let places: Reed[] = [];
	let tiles: readonly Tile[] = [];
	let dug = "";
	let ready = "";
	return {
		get tiles() {
			return tiles;
		},
		watch(moats, tick) {
			const keyOf = (list: readonly Stretch[]) =>
				list.map((moat) => `${moat.id} ${moat.tiles.length}`).join();
			const finished = moats.filter(
				({ begunTick, buildTicks }) => tick >= begunTick + buildTicks,
			);
			if (keyOf(finished) !== ready) {
				ready = keyOf(finished);
				for (const { meshes } of shown) {
					for (const mesh of meshes) mesh.dispose();
				}
				const wet = finished.flatMap((moat) => moat.tiles);
				shown = moatPieces(wet, heightAt, fineDetail).map(create);
				places = reedsOf(wet);
			}
			const isNew = keyOf(moats) !== dug;
			dug = keyOf(moats);
			if (isNew) tiles = moats.flatMap((moat) => moat.tiles);
			return isNew;
		},
		update(eye, seconds, isStill) {
			water.plugin.time = isStill ? 0 : seconds * CALM;
			for (const { piece, meshes } of shown) {
				const isSeen = sphereInView(
					eye,
					piece.x,
					piece.y,
					piece.z,
					piece.radius,
				);
				for (const mesh of meshes) mesh.setEnabled(isSeen);
			}
			const { list } = reeds;
			list.begin();
			for (const { x, y, turn, scale } of eye.distance < REEDS_TO
				? places
				: []) {
				const [px, pz] = [x * METERS_PER_TILE, y * METERS_PER_TILE];
				const height = heightAt(x, y);
				if (!sphereInView(eye, px, height + 1, pz, 2)) continue;
				const slot = list.add();
				writePlacement(
					list.data.matrix,
					slot * 16,
					Math.sin(turn),
					Math.cos(turn),
					scale,
					px,
					height,
					pz,
				);
				list.data.tint.set([...REED[slot % 2 ? 1 : 0], 1], slot * 4);
			}
			reeds.upload();
		},
	};
}
