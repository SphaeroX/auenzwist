/** Buildings in every state: site, finished, damaged, destroyed, and as a preview. */

import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { Material } from "@babylonjs/core/Materials/material";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { RawTexture2DArray } from "@babylonjs/core/Materials/Textures/rawTexture2DArray";
import type { Scene } from "@babylonjs/core/scene";
import {
	type Houses,
	type KindSize,
	METERS_PER_TILE,
	type StandingBuilding,
	type StandingKind,
} from "../sim/protocol";
import { Batch, createMesh } from "./batch";
import { baseHeight, type Damage, damageOf, facing } from "./building-look";
import {
	type BuildingModel,
	buildingModel,
	HEARTHS,
	hasScaffold,
	VARIANTS,
} from "./building-models";
import { type Eye, type Obstacle, sphereInView } from "./camera-rig";
import { castleSolids } from "./castle-model";
import { castleRuinModel } from "./castle-ruin";
import { hoistFlag, WIND } from "./flags";
import type { Ground } from "./ground";
import { clothOf } from "./houses";
import { writePlacement } from "./instance-list";
import type { ModelMesh } from "./model-builder";
import { mix } from "./noise";
import { RUIN_MS, Ruins } from "./ruins";
import { WHEEL, waterWheelModel } from "./scenery-models";
import { MILL_TURN, writePitched } from "./scenery-view";
import { rubbleModel, scaffoldModel } from "./site-models";
import { plumeOf, puffOf } from "./smoke";
import type { SpriteLayers } from "./sprites";
import { createSurfaceMaterial } from "./surface-material";
import type { Preview } from "./view";

type TintBatch = Batch<"tint">;

const SHADOW_REACH = 14;
/** Flames of one fire. */
const TONGUES = 5;
const RUBBLE_SINK_MS = 6_000;
/** Where ruins smoke, in metres per tile of their edge. */
const MIDDLE = [[0, 0]] as const;
const SMOULDERING = [
	[0.7, -0.85],
	[-1.15, 0.7],
	[0.1, 1.4],
] as const;
/** The wind blows to the right and a little towards the viewer. */
const UP = [0, 1, 0] as const;
/** Painted shields are as dim as the cloth they hang on; farther away nobody can read them. */
const CREST_TONE = 0.86;
const CREST_SHAPE = 280 / 240;
const CREST_VISIBLE_TO = 190;

/** One building between two snapshots; only what changes is written anew. */
interface Site {
	state: StandingBuilding;
	model: BuildingModel;
	key: string;
	size: number;
	/** Middle of the plot in metres. */
	x: number;
	y: number;
	z: number;
	sin: number;
	cos: number;
	damage: Damage;
	/** Angle of the water wheel in radians. */
	turned: number;
}

export interface Structures {
	/** Makes the models of these kinds in every state, so that none is made during play. */
	prepare(kinds: readonly StandingKind[]): void;
	/** Returns true when buildings or ruins were added or removed. */
	setBuildings(buildings: readonly StandingBuilding[], now: number): boolean;
	/** Fallen buildings whose ruins still lie there. */
	fallen(): StandingBuilding[];
	/** What the eye must not enter. */
	obstacles(): Obstacle[];
	setPreview(preview: Preview | null): void;
	/** The houses whose keeps are held. */
	setLitKeeps(owners: ReadonlySet<number>): void;
	/** `isStill`: no wheel turns, for players who want less motion. */
	update(
		eye: Eye,
		now: number,
		seconds: number,
		sprites: SpriteLayers,
		isStill: boolean,
	): void;
	heightOf(kind: StandingKind): number;
	/** Ground under a building in metres. */
	baseOf(x: number, y: number, size: number): number;
}

export function createStructures(
	scene: Scene,
	ground: Ground,
	surfaces: RawTexture2DArray,
	shadows: ShadowGenerator,
	sizeOf: KindSize,
	houses: Houses,
): Structures {
	const materialOf = (mode: "damage" | "rising" | "ghost") =>
		createSurfaceMaterial(mode, scene, surfaces, mode).material;
	const finished = materialOf("damage");
	const rising = materialOf("rising");
	// Walls without a top would show nothing from inside.
	rising.backFaceCulling = false;
	const ghost = materialOf("ghost");
	ghost.alpha = 0.72;
	ghost.transparencyMode = Material.MATERIAL_ALPHABLEND;
	ghost.needDepthPrePass = true;

	const models = new Map<string, BuildingModel>();
	const modelOf = (kind: StandingKind, variant: number): BuildingModel => {
		const key = `${kind} ${variant}`;
		const known = models.get(key);
		if (known) return known;
		const model = buildingModel(kind, sizeOf(kind), variant);
		models.set(key, model);
		return model;
	};
	const variantOf = (kind: StandingKind, id: number): number =>
		id % (VARIANTS[kind] ?? 1);

	// Every kind gets its draw call when it first appears.
	const batches = new Map<string, TintBatch>();
	const batchOf = (
		name: string,
		material: StandardMaterial,
		model: () => ModelMesh,
		casts: boolean,
	): TintBatch => {
		const known = batches.get(name);
		if (known) return known;
		const mesh = createMesh(name, model(), material, scene);
		mesh.receiveShadows = material !== ghost;
		const batch = new Batch(mesh, { tint: 4 }, 8);
		if (casts) batch.castShadows(shadows);
		if (material === ghost) mesh.alphaIndex = 1;
		batches.set(name, batch);
		return batch;
	};
	const place = (
		{ list }: TintBatch,
		{ x, y, z, sin, cos }: Pick<Site, "x" | "y" | "z" | "sin" | "cos">,
		[r, g, b]: readonly [number, number, number],
		w: number,
	): void => {
		const slot = list.add();
		writePlacement(list.data.matrix, slot * 16, sin, cos, 1, x, y, z);
		const { tint } = list.data;
		tint[slot * 4] = r;
		tint[slot * 4 + 1] = g;
		tint[slot * 4 + 2] = b;
		tint[slot * 4 + 3] = w;
	};

	const wheels = () => batchOf("mill wheel", finished, waterWheelModel, true);
	/** The wheel stands where nobody grinds. */
	const drawWheel = (
		{ model, sin, cos, turned, damage, ...site }: Omit<Site, "key" | "state">,
		{ list }: TintBatch,
		tint: readonly [number, number, number],
		w = damage.burnt,
	): void => {
		if (!model.wheel) return;
		const { at, radius } = model.wheel;
		const slot = list.add();
		writePitched(
			list.data.matrix,
			slot * 16,
			// Its axle runs from the wall to the water.
			[cos, -sin],
			turned,
			radius / WHEEL,
			site.x + cos * at[0] + sin * at[2],
			site.y + at[1],
			site.z - sin * at[0] + cos * at[2],
		);
		list.data.tint.set([...tint, w], slot * 4);
	};

	const baseOf = (x: number, y: number, size: number): number =>
		baseHeight(ground, null, x, y, size);

	const sites = new Map<number, Site>();
	const ruins = new Ruins(sizeOf);
	let preview: Preview | null = null;
	let lit: ReadonlySet<number> = new Set();
	let drawnAt = 0;

	/** Point of the model in world metres. */
	const toWorld = (
		{ x, y, z, sin, cos }: Site,
		[px, py, pz]: readonly [number, number, number],
		out: Float64Array,
	): Float64Array => {
		out[0] = x + cos * px + sin * pz;
		out[1] = y + py;
		out[2] = z - sin * px + cos * pz;
		return out;
	};
	const point = new Float64Array(3);
	const along = new Float64Array(3);

	const puffs = (
		sprites: SpriteLayers,
		eye: Eye,
		seconds: number,
		seed: number,
		count: number,
		size: number,
		tone: number,
		strength: number,
	): void => {
		for (let i = 0; i < count; i++) {
			const age = (seconds * 0.16 + i / count + seed * 0.37) % 1;
			const width = size * (0.5 + 1.7 * age);
			sprites.air.add(
				"smoke",
				(point[0] as number) + WIND[0] * age * age * 6 * size,
				(point[1] as number) + age * 6.5 * size,
				(point[2] as number) + WIND[2] * age * age * 6 * size,
				eye.right,
				width,
				eye.up,
				width,
				tone,
				tone,
				tone * 0.98,
				strength * Math.min(1, age * 6) * (1 - age) ** 1.3,
			);
		}
	};

	const drawExtras = (
		site: Site,
		eye: Eye,
		seconds: number,
		sprites: SpriteLayers,
	): void => {
		const { model, state, damage } = site;
		for (const top of model.flags) {
			toWorld(site, top, point);
			const [x, y, z] = point as unknown as [number, number, number];
			hoistFlag(sprites, state.owner, x, y, z, eye.distance);
		}
		if (eye.distance < CREST_VISIBLE_TO) {
			const { sin, cos } = site;
			along[0] = cos;
			along[2] = -sin;
			for (const { x, y, z, width } of model.crests) {
				toWorld(site, [x, y, z], point);
				sprites.ground.add(
					state.owner === 0 ? "crest0" : "crest1",
					point[0] as number,
					point[1] as number,
					point[2] as number,
					along,
					width,
					UP,
					width * CREST_SHAPE,
					CREST_TONE,
					CREST_TONE,
					CREST_TONE,
					1,
				);
			}
		}
		if (state.workers > 0 || HEARTHS.includes(state.kind)) {
			for (const mouth of model.smoke) {
				toWorld(site, mouth, point);
				puffs(sprites, eye, seconds, state.id, 5, 0.75, 0.82, 0.3);
			}
		}
		if (state.kind === "castle" && lit.has(state.owner)) {
			for (const [i, place] of (model.lights ?? []).entries()) {
				toWorld(site, place, point);
				const beat = seconds * 2.3 + i * 1.7;
				const height = 1.9 + 0.3 * Math.sin(beat * 3.1) * Math.sin(beat * 1.9);
				sprites.air.add(
					Math.floor(beat * 2) % 2 === 0 ? "flame" : "flame2",
					point[0] as number,
					(point[1] as number) + height * 0.4,
					point[2] as number,
					eye.right,
					1.2,
					UP,
					height,
					1,
					1,
					1,
					0.95,
				);
			}
		}
		if (!damage.smokes) return;
		// Large roofs burn higher.
		const blaze = 1 + 0.07 * (site.size - 2);
		const plume = plumeOf(site.size, damage.burns);
		const fires = damage.burns ? model.fires : model.fires.slice(0, 2);
		for (const [i, place] of fires.entries()) {
			toWorld(site, place, point);
			for (let k = 0; k < plume.puffs; k++) {
				const puff = puffOf(plume, seconds, k, i + state.id);
				const { drift, width, tone } = puff;
				sprites.air.add(
					"smoke",
					(point[0] as number) + WIND[0] * drift,
					(point[1] as number) + puff.rise,
					(point[2] as number) + WIND[2] * drift,
					eye.right,
					width,
					eye.up,
					width,
					tone,
					tone,
					tone * 0.98,
					puff.alpha,
				);
			}
			if (!damage.burns) continue;
			for (let tongue = 0; tongue < TONGUES; tongue++) {
				// Each tongue has its own place, size and beat; small ones die down and return.
				const own = ((tongue * 0.618 + i * 0.37 + state.id * 0.13) % 1) * 2 - 1;
				const beat = seconds * (1.7 + 0.5 * own) + tongue * 1.9 + i;
				const flicker =
					0.72 + 0.28 * Math.sin(beat * 4.3) * Math.sin(beat * 2.7 + own);
				const large = 1 - 0.62 * ((tongue * 0.38 + i * 0.21) % 1);
				const height = 3.3 * large * flicker * blaze;
				const off = (tongue / (TONGUES - 1) - 0.5) * 2.4 + own * 0.35;
				sprites.air.add(
					Math.floor(beat * 2 + own) % 2 === 0 ? "flame" : "flame2",
					(point[0] as number) + off * blaze,
					// Rooted in the roof, which falls away beside the ridge.
					(point[1] as number) + height * 0.4 - 0.22 * Math.abs(off),
					(point[2] as number) + own * 0.7,
					eye.right,
					(0.8 + 0.9 * large) * blaze,
					UP,
					height,
					1,
					1,
					1,
					0.9,
				);
			}
		}
	};

	const siteOf = (state: StandingBuilding): Site => {
		const { id, kind, x, y, rotation } = state;
		const size = sizeOf(kind);
		const variant = variantOf(kind, id);
		const angle = facing(ground, kind, x, y, size, rotation);
		return {
			state,
			model: modelOf(kind, variant),
			key: `${kind} ${variant}`,
			size,
			x: (x + size / 2) * METERS_PER_TILE,
			y: baseHeight(ground, kind, x, y, size),
			z: (y + size / 2) * METERS_PER_TILE,
			sin: Math.sin(angle),
			cos: Math.cos(angle),
			damage: damageOf(state.hp, state.maxHp),
			turned: 0,
		};
	};

	return {
		heightOf: (kind) => modelOf(kind, 0).height,
		baseOf,
		prepare(kinds) {
			for (const kind of kinds) {
				const { mesh, wheel } = modelOf(kind, 0);
				if (wheel) {
					wheels();
					batchOf("mill wheel ghost", ghost, waterWheelModel, false);
				}
				batchOf(`${kind} 0`, finished, () => mesh, true);
				batchOf(`${kind} 0 rising`, rising, () => mesh, false);
				batchOf(`${kind} ghost`, ghost, () => mesh, false);
			}
		},
		setBuildings(buildings, now) {
			let changed = false;
			const present = new Set<number>();
			for (const state of buildings) {
				present.add(state.id);
				const site = sites.get(state.id);
				if (!site) {
					sites.set(state.id, siteOf(state));
					changed = true;
					continue;
				}
				site.state = state;
				site.damage =
					state.progress < 1 ? damageOf(1, 1) : damageOf(state.hp, state.maxHp);
			}
			for (const [id, { state }] of sites) {
				if (present.has(id)) continue;
				sites.delete(id);
				changed = true;
				ruins.fall(state, now);
			}
			return ruins.settle(buildings, now) || changed;
		},
		fallen: () => ruins.all.map(({ state }) => state),
		obstacles: () =>
			[...sites.values()].flatMap(({ state, size, model, x, y, z }) => {
				const solids = state.kind === "castle" && castleSolids(size);
				const half = (size * METERS_PER_TILE) / 2;
				const whole = { x0: -half, x1: half, z0: -half, z1: half };
				return (solids || [{ ...whole, top: model.height }]).map((box) => ({
					x0: x + box.x0,
					x1: x + box.x1,
					z0: z + box.z0,
					z1: z + box.z1,
					top: y + box.top,
				}));
			}),
		setPreview(next) {
			preview = next;
		},
		setLitKeeps(owners) {
			lit = owners;
		},
		update(eye, now, seconds, sprites, isStill) {
			const passed = Math.min(0.2, Math.max(0, seconds - drawnAt));
			drawnAt = seconds;
			for (const batch of batches.values()) batch.list.begin();
			for (const site of sites.values()) {
				const { x, y, z, size, model, key, state } = site;
				const radius = size * METERS_PER_TILE * 0.72 + model.height * 0.4;
				if (
					!sphereInView(eye, x, y + model.height / 2, z, radius + SHADOW_REACH)
				) {
					continue;
				}
				const cloth = clothOf(state.owner, eye.distance, houses);
				if (state.progress >= 1) {
					place(
						batchOf(key, finished, () => model.mesh, true),
						site,
						cloth,
						// Stone blackens less than timber and reed.
						site.damage.burnt * (state.kind === "castle" ? 0.55 : 1),
					);
					if (model.wheel) {
						const grinds = state.workers > 0 && state.stall === "none";
						if (grinds && !isStill) site.turned += passed * MILL_TURN;
						drawWheel(site, wheels(), cloth);
					}
					drawExtras(site, eye, seconds, sprites);
					continue;
				}
				const stands = mix(0.25, model.height + 0.1, state.progress);
				place(
					batchOf(`${key} rising`, rising, () => model.mesh, false),
					site,
					cloth,
					stands,
				);
				if (!hasScaffold(state.kind)) continue;
				const poles = Math.min(9, model.height * 0.75);
				place(
					batchOf(
						`scaffold ${size} ${poles.toFixed(1)}`,
						rising,
						() => scaffoldModel(size, poles),
						false,
					),
					site,
					cloth,
					stands + 2.4,
				);
			}

			for (const { state, size, since, stays } of ruins.all) {
				const age = now - since;
				const left = stays
					? 1
					: Math.min(1, Math.max(0, (RUIN_MS - age) / RUBBLE_SINK_MS));
				const x = (state.x + size / 2) * METERS_PER_TILE;
				const y = baseOf(state.x, state.y, size);
				const z = (state.y + size / 2) * METERS_PER_TILE;
				if (!sphereInView(eye, x, y, z, size * 4)) continue;
				const isCastle = state.kind === "castle";
				place(
					batchOf(
						isCastle ? "castle ruin" : `rubble ${size}`,
						finished,
						() => (isCastle ? castleRuinModel(size) : rubbleModel(size)),
						true,
					),
					{ x, y: y - (1 - left) * 3, z, sin: 0, cos: 1 },
					clothOf(state.owner, eye.distance, houses),
					0.4,
				);
				// A castle smoulders on in several places.
				const faint = isCastle ? 0.35 : 0;
				const strength = Math.max(faint, 0.5 * (1 - (3 * age) / RUIN_MS));
				if (strength <= 0) continue;
				for (const [dx, dz] of isCastle ? SMOULDERING : MIDDLE) {
					point[0] = x + dx * size;
					point[1] = y + 0.8;
					point[2] = z + dz * size;
					puffs(sprites, eye, seconds, x + dx, 6, 1.9, 0.25, strength);
				}
			}

			if (preview) {
				const { building: kind, x, y, rotation, allowed } = preview;
				const size = sizeOf(kind);
				const model = modelOf(kind, 0);
				const angle = facing(ground, kind, x, y, size, rotation);
				const tint = allowed
					? ([0.72, 0.86, 0.5] as const)
					: ([0.85, 0.2, 0.15] as const);
				const planned = {
					model,
					size,
					x: (x + size / 2) * METERS_PER_TILE,
					y: baseHeight(ground, kind, x, y, size),
					z: (y + size / 2) * METERS_PER_TILE,
					sin: Math.sin(angle),
					cos: Math.cos(angle),
					damage: damageOf(1, 1),
					turned: 0,
				};
				place(
					batchOf(`${kind} ghost`, ghost, () => model.mesh, false),
					planned,
					tint,
					1,
				);
				if (model.wheel) {
					const batch = batchOf(
						"mill wheel ghost",
						ghost,
						waterWheelModel,
						false,
					);
					drawWheel(planned, batch, tint, 1);
				}
			}
			for (const batch of batches.values()) batch.upload();
		},
	};
}
