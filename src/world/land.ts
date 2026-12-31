/** Ground, river, bridges and plants in the scene. */

import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import { Constants } from "@babylonjs/core/Engines/constants";
import type { ThinEngine } from "@babylonjs/core/Engines/thinEngine";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { Material } from "@babylonjs/core/Materials/material";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import type { RawTexture2DArray } from "@babylonjs/core/Materials/Textures/rawTexture2DArray";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { Snapshot, StandingBuilding, Tile, Ways } from "../sim/protocol";
import { Batch, createMesh } from "./batch";
import { bridgeModel } from "./bridge-model";
import {
	bareEarthBox,
	knotsOf,
	type LaidWay,
	paintPieces,
	piecesOf,
} from "./built-ways";
import { type Eye, sphereInView } from "./camera-rig";
import { drawLate } from "./draw-order";
import { Flock } from "./flock";
import type { Ground } from "./ground";
import { terrainChunks, waterChunks } from "./land-mesh";
import { paintMarkets } from "./markets";
import type { ModelMesh } from "./model-builder";
import { clearPlots, clearWays, plantNature } from "./nature";
import {
	broadleafModel,
	bushModel,
	coniferModel,
	cropModel,
	reedModel,
	rockModel,
} from "./nature-models";
import { clamp, smoothstep } from "./noise";
import type { QualitySettings } from "./quality";
import { createRiver } from "./river";
import { cullScatter, type Scatter, type Yielding } from "./scatter";
import {
	fenceModel,
	flowerModel,
	haystackModel,
	marketCrossModel,
	sheepModel,
	stallModel,
} from "./scenery-models";
import { createSurfaceMaterial } from "./surface-material";
import { layOutWays, paintWays } from "./ways";
import { paintWear, type SizeOf, wearArea, wearSizeFor } from "./wear";
import { MakeWay, type Man, soldiersOf, viewOf } from "./yield";

/** Animals, fences and hay are left out from here on where graphics are weak, in metres. */
const WEAK_TO = 170;
/** Metres outside the picture from which a tree still throws its shadow into it. */
const SHADOW_REACH = 9;

/** Seconds between two looks at the soldiers, and between two steps of what makes way. */
const LOOK = 0.1;
const STEP = 0.05;
/** Sheep keep to land that lies higher above the river, in metres. */
const DRY = 0.5;

type PlantBatch = Batch<"tint">;

interface Plant {
	scatter: Scatter;
	near: PlantBatch;
	far: PlantBatch;
	small: boolean;
	/** Only where the GPU has power to spare. */
	detail?: boolean;
	/** Farthest eye that sees it on weak graphics, in metres. */
	weakTo?: number;
	/** Must be written anew though the camera rests. */
	stale?: boolean;
}

/** Both engines have it, but their common type does not name it. */
type PartialUpload = Pick<ThinEngine, "updateTextureData">;

export interface Land {
	/** Clears plots and treads paths. Call when buildings were added or removed. */
	settle(buildings: readonly StandingBuilding[]): void;
	/** Tiles under walls: nothing grows there. */
	setWalls(tiles: readonly Tile[]): void;
	/** Lays the earth of built ways. `changed` are the tiles where it is new or gone. */
	layWays(ways: readonly LaidWay[], changed: readonly Tile[]): void;
	/** Looks where soldiers are, for whom things make way. */
	watch(snapshot: Snapshot): void;
	/** Other places that must be seen: siege gear, also as a plan. */
	show(places: readonly Man[]): void;
	update(eye: Eye, seconds: number, settings: QualitySettings): void;
}

export function createLand(
	scene: Scene,
	ground: Ground,
	surfaces: RawTexture2DArray,
	matt: StandardMaterial,
	shadows: ShadowGenerator,
	sizeOf: SizeOf,
	castleSize: number,
	/** Square picture from `groundSteps`. */
	groundPixels: Uint8Array,
	trails: Ways["trails"],
	/** Weak graphics do without the shadows of small things and without fine ground. */
	{ fineDetail }: QualitySettings,
): Land {
	const { map } = ground;
	const soil = createSurfaceMaterial("ground", scene, surfaces, "ground");
	const pictureSide = Math.sqrt(groundPixels.length / 4);
	const picture = RawTexture.CreateRGBATexture(
		groundPixels,
		pictureSide,
		pictureSide,
		scene,
		true,
		false,
		Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
	);
	picture.wrapU = picture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
	picture.anisotropicFilteringLevel = 4;
	soil.material.diffuseTexture = picture;
	const wearSize = wearSizeFor(map);
	const wearPixels = new Uint8Array(wearSize * wearSize * 4);
	const wear = RawTexture.CreateRGBATexture(
		wearPixels,
		wearSize,
		wearSize,
		scene,
		false,
		false,
		Constants.TEXTURE_BILINEAR_SAMPLINGMODE,
	);
	wear.wrapU = wear.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
	soil.plugin.wear = { texture: wear, area: wearArea(map) };

	/** Everything but the built ways, so that these can change without the rest. */
	const base = new Uint8Array(wearPixels.length);
	let ways: readonly LaidWay[] = [];
	let walls: readonly Tile[] = [];
	const clearBuiltWays = (): void =>
		clearWays(
			nature,
			map,
			ways.flatMap((way) => way.tiles),
		);
	const layEarth = (box: Parameters<typeof paintPieces>[4]): void => {
		const pieces = piecesOf(ways, knotsOf(ways, trails), (x, y) =>
			["bridge", "ford"].includes(ground.terrainAt(x + 0.5, y + 0.5)),
		);
		const drynessAt = (x: number, y: number) =>
			smoothstep(0, 0.6, ground.bedAt(x, y));
		paintPieces(wearPixels, map, pieces, drynessAt, box);
		clearBuiltWays();
	};
	/** Trodden ways and markets never change; the yards of the buildings are laid over them. */
	const trodden = new Uint8Array(wearPixels.length);
	paintWays(trodden, ground, layOutWays(ground, castleSize));
	paintMarkets(trodden, ground);

	const chunks = terrainChunks(ground, fineDetail ? 0 : 1).map(
		(chunk, index) => {
			const mesh = createMesh(
				`ground ${index}`,
				chunk.mesh,
				soil.material,
				scene,
			);
			mesh.setVerticesData(VertexBuffer.UVKind, chunk.uvs);
			drawLate(mesh);
			mesh.receiveShadows = true;
			return { mesh, chunk };
		},
	);

	const river = createSurfaceMaterial("river", scene, surfaces, "water");
	river.material.transparencyMode = Material.MATERIAL_ALPHABLEND;
	const waters = waterChunks(ground, createRiver(ground)).map(
		(chunk, index) => {
			const mesh = createMesh(
				`river ${index}`,
				chunk.mesh,
				river.material,
				scene,
			);
			mesh.receiveShadows = true;
			mesh.alphaIndex = 1;
			return { mesh, chunk };
		},
	);

	for (const [index, bridge] of ground.bridges.entries()) {
		const mesh = createMesh(
			`bridge ${index}`,
			bridgeModel(ground, bridge),
			matt,
			scene,
		);
		mesh.receiveShadows = true;
		shadows.addShadowCaster(mesh, false);
	}

	const foliage = createSurfaceMaterial(
		"foliage",
		scene,
		surfaces,
		"foliage",
	).material;
	foliage.backFaceCulling = false;
	const batch = (mesh: Mesh, casts: boolean): PlantBatch => {
		mesh.receiveShadows = true;
		const plants = new Batch(mesh, { tint: 4 }, 256);
		return casts ? plants.castShadows(shadows) : plants;
	};
	const nature = plantNature(ground, castleSize);
	const make = (name: string, model: Parameters<typeof createMesh>[1]) =>
		createMesh(name, model, foliage, scene);
	const tree = (
		name: string,
		scatter: Scatter,
		model: (detailed: boolean) => Parameters<typeof createMesh>[1],
	): Plant => ({
		scatter,
		near: batch(make(`${name} near`, model(true)), true),
		far: batch(make(`${name} far`, model(false)), true),
		small: false,
	});
	const small = (
		name: string,
		scatter: Scatter,
		model: Parameters<typeof createMesh>[1],
		casts: boolean,
	): Plant => {
		const only = batch(make(name, model), casts);
		return { scatter, near: only, far: only, small: true };
	};
	/** Animals, hay and wood: closed bodies without holes. */
	const solid = (name: string, scatter: Scatter, model: ModelMesh): Plant => {
		const only = batch(createMesh(name, model, matt, scene), fineDetail);
		return { scatter, near: only, far: only, small: true, weakTo: WEAK_TO };
	};
	const sheep = solid("sheep", nature.sheep, sheepModel());
	const plants: Plant[] = [
		tree("conifer", nature.conifers, coniferModel),
		tree("broadleaf", nature.broadleaves, broadleafModel),
		small("bush", nature.bushes, bushModel(), true),
		small("rock", nature.rocks, rockModel(), true),
		small("reed", nature.reeds, reedModel(), false),
		{ ...small("crop", nature.crops, cropModel(), false), detail: true },
		{ ...small("flower", nature.flowers, flowerModel(), false), detail: true },
		solid("haystack", nature.haystacks, haystackModel()),
		sheep,
		solid("fence", nature.fences, fenceModel()),
		// Markets matter for the match, so they are seen from everywhere.
		...(map.markets
			? [
					{
						...solid("market cross", nature.crosses, marketCrossModel()),
						weakTo: Number.POSITIVE_INFINITY,
					},
					{
						...solid("stall", nature.stalls, stallModel()),
						weakTo: Number.POSITIVE_INFINITY,
					},
				]
			: []),
	];

	let houses: readonly StandingBuilding[] = [];
	const flock = new Flock(
		nature.sheep,
		(x, y) => {
			const kind = ground.terrainAt(x, y);
			return (
				(kind === "grass" || kind === "forest") &&
				ground.bedAt(x, y) > DRY &&
				!houses.some((house) => {
					const size = sizeOf(house);
					return (
						x > house.x - 0.2 &&
						x < house.x + size + 0.2 &&
						y > house.y - 0.2 &&
						y < house.y + size + 0.2
					);
				})
			);
		},
		(x, y) => ground.bedAt(x, y),
	);
	const manners: readonly (readonly [Scatter, Yielding])[] = [
		[nature.conifers, "thin"],
		[nature.broadleaves, "thin"],
		[nature.bushes, "thin"],
		[nature.rocks, "sink"],
		[nature.haystacks, "sink"],
		[nature.fences, "sink"],
		[nature.stalls, "sink"],
	];
	const yielding = plants.flatMap((plant) => {
		const manner = manners.find(([scatter]) => scatter === plant.scatter);
		return manner ? [{ plant, way: new MakeWay(...manner) }] : [];
	});
	let men: readonly Man[] = [];
	let places: readonly Man[] = [];
	let last: number | null = null;
	let sinceLook = LOOK;
	let sinceStep = 0;
	/** Moves what makes way, in steps: every step writes the changed plants anew. */
	const makeWay = (eye: Eye, passed: number): void => {
		sinceLook += passed;
		sinceStep += passed;
		if (sinceLook >= LOOK) {
			sinceLook = 0;
			const view = viewOf(eye);
			const all = places.length > 0 ? [...men, ...places] : men;
			for (const { way } of yielding) way.watch(all, view);
			flock.watch(men);
		}
		for (const { plant, way } of sinceStep >= STEP ? yielding : []) {
			if (way.advance(sinceStep)) plant.stale = true;
		}
		if (sinceStep >= STEP) sinceStep = 0;
		if (flock.advance(passed)) sheep.stale = true;
	};

	let stale = true;
	const lastView = new Float32Array(16);
	const moved = (eye: Eye): boolean => {
		let changed = false;
		for (let i = 0; i < 16; i++) {
			if (lastView[i] !== eye.viewMatrix[i]) changed = true;
			lastView[i] = eye.viewMatrix[i] as number;
		}
		return changed;
	};

	return {
		settle(buildings) {
			houses = buildings;
			clearPlots(nature, buildings, sizeOf, walls);
			paintWear(base, map, buildings, sizeOf);
			for (let i = 0; i < trodden.length; i += 4) {
				if ((trodden[i] as number) > (base[i] as number)) {
					base[i] = trodden[i] as number;
				}
			}
			wearPixels.set(base);
			layEarth(null);
			wear.update(wearPixels);
			stale = true;
		},
		setWalls(next) {
			walls = next;
			clearPlots(nature, houses, sizeOf, walls);
			clearBuiltWays();
			stale = true;
		},
		layWays(next, changed) {
			ways = next;
			const box = bareEarthBox(changed, map, wearSize);
			const [width, height] = [box.x1 - box.x0, box.y1 - box.y0];
			if (width <= 0 || height <= 0) return;
			const rowAt = (pixels: Uint8Array, y: number) => {
				const start = (y * wearSize + box.x0) * 4;
				return pixels.subarray(start, start + width * 4);
			};
			for (let y = box.y0; y < box.y1; y++) {
				rowAt(wearPixels, y).set(rowAt(base, y));
			}
			layEarth(box);
			// Only the part that changed goes to the GPU.
			const part = new Uint8Array(width * height * 4);
			for (let y = 0; y < height; y++) {
				part.set(rowAt(wearPixels, box.y0 + y), y * width * 4);
			}
			const texture = wear.getInternalTexture();
			if (texture) {
				const engine = scene.getEngine() as AbstractEngine & PartialUpload;
				engine.updateTextureData(texture, part, box.x0, box.y0, width, height);
			}
			stale = true;
		},
		watch(snapshot) {
			men = soldiersOf(snapshot);
		},
		show(next) {
			places = next;
		},
		update(eye, seconds, settings) {
			river.plugin.time = seconds;
			// After a pause of the page nothing jumps.
			makeWay(eye, last === null ? 0 : clamp(seconds - last, 0, 0.1));
			last = seconds;
			const isNew = moved(eye) || stale;
			stale = false;
			if (isNew) {
				for (const { mesh, chunk } of chunks) {
					mesh.setEnabled(
						sphereInView(eye, chunk.x, chunk.y, chunk.z, chunk.radius),
					);
				}
				for (const { mesh, chunk } of waters) {
					mesh.setEnabled(sphereInView(eye, chunk.x, 0, chunk.z, chunk.radius));
				}
			}
			// Seen from close up, a tree in between would hide the target.
			const clear = eye.distance * 0.72 * smoothstep(110, 60, eye.distance);
			for (const plant of plants) {
				if (!isNew && !plant.stale) continue;
				plant.stale = false;
				const { scatter, near, far, small: tiny, detail } = plant;
				const weakTo = plant.weakTo ?? scatter.visibleTo;
				near.list.begin();
				far.list.begin();
				if (
					eye.distance < (settings.fineDetail ? scatter.visibleTo : weakTo) &&
					(settings.fineDetail || !detail)
				) {
					cullScatter(
						scatter,
						eye,
						settings.treeDistance,
						near.list,
						far.list,
						tiny ? 0 : SHADOW_REACH,
						tiny ? 0 : clear,
					);
				}
				near.upload();
				if (far !== near) far.upload();
			}
		},
	};
}
