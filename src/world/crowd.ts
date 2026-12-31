/** All figures: chosen level, movement and carried goods, written once per image. */

import { BakedVertexAnimationManager } from "@babylonjs/core/BakedVertexAnimation/bakedVertexAnimationManager";
import { Skeleton } from "@babylonjs/core/Bones/skeleton";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Constants } from "@babylonjs/core/Engines/constants";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import type { Scene } from "@babylonjs/core/scene";
import {
	ACTIVITIES,
	type FieldCraft,
	type Houses,
	METERS_PER_TILE,
	type Snapshot,
	WARES,
} from "../sim/protocol";
import { Batch, createMesh } from "./batch";
import type { Bystander } from "./bystanders";
import { type Eye, sphereInView } from "./camera-rig";
import type { Crown } from "./crown";
import { clipOf, cycleOf, kindOfTroop } from "./figure-look";
import {
	FIGURE_KINDS,
	FIGURE_LEVELS,
	type FigureKind,
	type FigureLevel,
	figureLevelOf,
	figureModel,
	loadModel,
	type SkinnedMesh,
} from "./figure-models";
import { FALLEN_MS, type FigureTracker, GAIT_NAMES } from "./figure-tracker";
import type { Ground } from "./ground";
import { horseModel } from "./horse-model";
import {
	createHorseTexture,
	type Gait,
	HORSE_CLIPS,
	HORSE_OF,
} from "./horse-skeleton";
import { clothOf, PLAIN_CLOTH } from "./houses";
import { writePlacement } from "./instance-list";
import { clamp, smoothstep } from "./noise";
import type { QualitySettings } from "./quality";
import {
	CLIP_FRAMES,
	CLIPS,
	createBoneTexture,
	joinTextures,
} from "./skeleton";
import type { SpriteLayer } from "./sprites";

const ANIMATION = "bakedVertexAnimationSettingsInstanced";
const MAN = 1.8;
const STANDING = ACTIVITIES.indexOf("stand");
const WORKING = ACTIVITIES.indexOf("work");
const FIGHTING = ACTIVITIES.indexOf("fight");
const FALL_MS = 900;
/** Fallen figures sink into the ground in their last moments. */
const SINK_MS = 1200;
const NEAR_LOAD_PIXELS = 14;
/** Under the trees men are lit a little more, or nobody would find them. */
const IN_FOREST = 1.36;
const EAST = [1, 0, 0] as const;
const SOUTH = [0, 0, 1] as const;

type FigureBatch = Batch<"tint" | typeof ANIMATION>;

export interface Crowd {
	/** People beside the simulation, see `bystanders`. */
	bystanders: readonly Bystander[];
	/** Squads with set spears or in a charge. Key = id. */
	craft: Snapshot["fieldCraft"];
	/** `pixelHeight` is the height of the drawn picture in pixels. */
	update(
		eye: Eye,
		pixelHeight: number,
		settings: QualitySettings,
		marks: SpriteLayer,
	): void;
}

export function createCrowd(
	scene: Scene,
	ground: Ground,
	figures: FigureTracker,
	crown: Crown,
	material: StandardMaterial,
	shadows: ShadowGenerator,
	settings: QualitySettings,
	houses: Houses,
): Crowd {
	const men = createBoneTexture();
	const bones = joinTextures([men, createHorseTexture()]);
	const animation = new BakedVertexAnimationManager(scene);
	animation.texture = RawTexture.CreateRGBATexture(
		bones.data,
		bones.width,
		bones.height,
		scene,
		false,
		false,
		Constants.TEXTURE_NEAREST_SAMPLINGMODE,
		Constants.TEXTURETYPE_FLOAT,
	);
	// The frame comes with every instance, so the clock stands still.
	animation.time = 0;
	const skeleton = new Skeleton("figures", "figures", scene);

	const inLevels = (
		title: string,
		build: (name: FigureLevel["name"]) => SkinnedMesh,
	): FigureBatch[] =>
		FIGURE_LEVELS.map(({ name }, level) => {
			const source = build(name);
			const mesh = createMesh(`${title} ${name}`, source, material, scene);
			mesh.setVerticesData(
				VertexBuffer.MatricesIndicesKind,
				source.boneIndices,
				false,
				4,
			);
			mesh.setVerticesData(
				VertexBuffer.MatricesWeightsKind,
				source.boneWeights,
				false,
				4,
			);
			// Without a skeleton the shader only evaluates the first influence.
			mesh.skeleton = skeleton;
			mesh.numBoneInfluencers = source.influences;
			mesh.bakedVertexAnimationManager = animation;
			mesh.receiveShadows = true;
			const batch = new Batch(mesh, { tint: 4, [ANIMATION]: 4 } as const, 64);
			return level < settings.shadowLevels ? batch.castShadows(shadows) : batch;
		});
	const batches = {} as Record<FigureKind, FigureBatch[]>;
	for (const kind of FIGURE_KINDS) {
		batches[kind] = inLevels(kind, (name) => figureModel(kind, name));
	}
	const horses = inLevels("horse", horseModel);
	const skinned = [...Object.values(batches), horses].flat();
	const loads = WARES.map((good) => {
		const mesh = createMesh(`load ${good}`, loadModel(good), material, scene);
		mesh.receiveShadows = true;
		return new Batch(mesh, { tint: 4 }, 32);
	});
	const drawn = new Int32Array(FIGURE_LEVELS.length);

	const crowd: Crowd = {
		bystanders: [],
		craft: undefined,
		update(eye, pixelHeight, { shadowLevels, figureLimits }, marks) {
			for (const batch of skinned) batch.list.begin();
			for (const load of loads) load.list.begin();
			drawn.fill(0);
			const grown = 1 + 0.25 * smoothstep(60, 200, eye.distance);
			const [ex, ey, ez] = eye.position as unknown as [number, number, number];
			const [fx, fy, fz] = eye.forward as unknown as [number, number, number];
			const perMeter = pixelHeight / 2 / eye.tanY;

			const draw = (
				id: number,
				owner: number,
				kind: FigureKind,
				tileX: number,
				tileY: number,
				sin: number,
				cos: number,
				carried: number,
				fallen: number,
				activity: number,
				walked: number,
				gait: Gait,
				lift: number,
				craft?: FieldCraft["state"],
			): void => {
				const x = tileX * METERS_PER_TILE;
				const z = tileY * METERS_PER_TILE;
				const y = ground.heightAt(tileX, tileY) + lift;
				if (!sphereInView(eye, x, y + 1, z, 3)) return;
				const depth = Math.max(
					1,
					(x - ex) * fx + (y - ey) * fy + (z - ez) * fz,
				);
				const pixels = (MAN * grown * perMeter) / depth;
				const level = figureLevelOf(pixels, drawn, figureLimits);
				drawn[level] = (drawn[level] as number) + 1;

				const isRider = kind === "mountedKnight";
				const clip =
					fallen > 0
						? isRider
							? "rideFall"
							: "fall"
						: clipOf(kind, activity, carried >= 0, gait, craft);
				const cycle =
					fallen > 0
						? clamp(fallen / FALL_MS, 0, 0.999)
						: cycleOf(clip, walked, figures.tick, id);
				const sunk =
					fallen > 0
						? smoothstep(FALLEN_MS - SINK_MS, FALLEN_MS, fallen) * 0.5
						: 0;

				const cloth =
					kind === "civilian"
						? (PLAIN_CLOTH[Math.abs(id) % PLAIN_CLOTH.length] as readonly [
								number,
								number,
								number,
							])
						: clothOf(owner, eye.distance, houses);
				const light =
					(1.02 + ((Math.abs(id) * 0.37) % 1) * 0.16) *
					(ground.terrainAt(tileX, tileY) === "forest" ? IN_FOREST : 1);
				const put = (batch: FigureBatch, row: number): void => {
					const { list } = batch;
					const at = list.add();
					const { matrix, tint, [ANIMATION]: frames } = list.data;
					writePlacement(matrix, at * 16, sin, cos, grown, x, y - sunk, z);
					frames[at * 4] = row;
					frames[at * 4 + 1] = row + CLIP_FRAMES - 1;
					frames[at * 4 + 2] = Math.floor(cycle * CLIP_FRAMES) + 0.5;
					frames[at * 4 + 3] = 0;
					tint[at * 4] = cloth[0];
					tint[at * 4 + 1] = cloth[1];
					tint[at * 4 + 2] = cloth[2];
					tint[at * 4 + 3] = light;
				};
				put(batches[kind][level] as FigureBatch, CLIPS[clip] * CLIP_FRAMES);
				const mount = HORSE_OF[clip];
				if (mount) {
					const row = men.height + HORSE_CLIPS[mount] * CLIP_FRAMES;
					put(horses[level] as FigureBatch, row);
				}

				if (level >= shadowLevels && sunk === 0 && pixels > 7) {
					marks.add(
						"soft",
						x + 0.25,
						y + 0.06,
						z - 0.1,
						EAST,
						(isRider ? 3 : 1.7) * grown,
						SOUTH,
						(isRider ? 2.4 : 1.2) * grown,
						0,
						0,
						0,
						0.42,
					);
				}
				const load = loads[carried];
				if (load && fallen === 0 && pixels > NEAR_LOAD_PIXELS) {
					const slotOfLoad = load.list.add();
					writePlacement(
						load.list.data.matrix,
						slotOfLoad * 16,
						sin,
						cos,
						grown,
						x,
						y,
						z,
					);
					load.list.data.tint.fill(1, slotOfLoad * 4, slotOfLoad * 4 + 4);
				}
			};
			for (let slot = 0; slot < figures.slots; slot++) {
				if (!figures.alive[slot]) continue;
				const id = figures.id[slot] as number;
				// Who serves gear turns to it. In a fight and in death he is his own man.
				const own = figures.activity[slot] as number;
				const station = own < FIGHTING ? crown.stations.get(id) : undefined;
				draw(
					id,
					figures.owner[slot] as number,
					kindOfTroop(figures.troop[slot] as number),
					(figures.x[slot] as number) + (crown.shiftX[slot] as number),
					(figures.y[slot] as number) + (crown.shiftY[slot] as number),
					station ? Math.sin(station.yaw) : (figures.sin[slot] as number),
					station ? Math.cos(station.yaw) : (figures.cos[slot] as number),
					figures.carries[slot] as number,
					figures.fallen[slot] as number,
					crown.climbs(id) ? WORKING : (station?.activity ?? own),
					figures.walked[slot] as number,
					GAIT_NAMES[figures.gait[slot] as number] ?? "walk",
					crown.lift[slot] as number,
					crowd.craft?.get(figures.squad[slot] as number)?.state,
				);
			}
			for (const { id, owner, x, y, yaw } of crowd.bystanders) {
				draw(
					id,
					owner,
					"civilian",
					x,
					y,
					Math.sin(yaw),
					Math.cos(yaw),
					-1,
					0,
					STANDING,
					0,
					"walk",
					0,
				);
			}
			for (const batch of skinned) batch.upload();
			for (const load of loads) load.upload();
		},
	};
	return crowd;
}
