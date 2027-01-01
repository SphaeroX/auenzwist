/** Loaded rafts on their way down the river. */

import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";
import {
	type GameMap,
	type Houses,
	type KindSize,
	METERS_PER_TILE,
	type RaftState,
	type Snapshot,
	type StandingBuilding,
	WARES,
	type Ware,
} from "../sim/protocol";
import { Batch, createMesh } from "./batch";
import { type Eye, sphereInView } from "./camera-rig";
import { clothOf } from "./houses";
import { writePlacement } from "./instance-list";
import type { ModelMesh } from "./model-builder";
import { smoothstep } from "./noise";
import { raftCourse } from "./raft-course";
import { cargoModel, DECK, raftModel } from "./raft-models";
import type { Vessel } from "./scenery";
import { PILE_SCALE, type PilePlace } from "./staple-piles";
import type { SizeOf } from "./wear";

const TURN = (2 * Math.PI) / 1024;
/** Tiles by which a raft lies off the pier until it is clear of it. */
const BERTH = 0.75;
const PER_PILE = 10;
/** Tiles from one raft to the next when a landing sends two at once. */
const BEHIND = 2.2;
/** Tiles between the middle of a raft and anything it passes. */
const CLEARANCE = 1.2;

export interface RaftPlace {
	owner: number;
	ware: Ware;
	amount: number;
	/** Tiles. */
	x: number;
	y: number;
	sin: number;
	cos: number;
}

/** Metres along the raft at which the piles lie. */
export const piles = (amount: number): readonly number[] =>
	amount > PER_PILE ? [1.35, -0.75] : [0.4];

/** Shifts a raft away from the piers of its owner: its way begins right before one. `null`: from all. */
export function offPier(
	owner: number | null,
	x: number,
	y: number,
	buildings: Snapshot["buildings"],
	sizeOf: KindSize,
): { x: number; y: number } {
	for (const pier of buildings) {
		if (pier.kind !== "landing") continue;
		if (owner !== null && pier.owner !== owner) continue;
		const size = sizeOf(pier.kind);
		const outside = (at: number, from: number): number =>
			at - Math.min(from + size, Math.max(from, at));
		const [dx, dy] = [outside(x, pier.x), outside(y, pier.y)];
		const far = Math.hypot(dx, dy);
		if (far === 0 || far > 3) continue;
		const push = BERTH * (1 - smoothstep(0.8, 3, far));
		return { x: x + (dx / far) * push, y: y + (dy / far) * push };
	}
	return { x, y };
}

/** True if rafts from one of the landings would run into the vessel. */
export function isInFairway(
	{ x, y, sin, cos, halfLength, halfWidth }: Vessel,
	buildings: readonly StandingBuilding[],
	map: GameMap,
	sizeOf: SizeOf,
): boolean {
	return buildings.some(
		(building) =>
			building.kind === "landing" &&
			(raftCourse(map, building, sizeOf(building)) ?? []).some((tile) => {
				const [dx, dy] = [tile.x + 0.5 - x, tile.y + 0.5 - y];
				const along = Math.abs(dx * sin + dy * cos) - halfLength;
				const across = Math.abs(dx * cos - dy * sin) - halfWidth;
				return Math.hypot(Math.max(0, along), Math.max(0, across)) < CLEARANCE;
			}),
	);
}

/** Two rafts that left one landing at once are in the same place for the simulation. */
const isBeside =
	({ owner, x, y, ticksLeft }: RaftState) =>
	(other: RaftState): boolean =>
		other.owner === owner &&
		other.x === x &&
		other.y === y &&
		other.ticksLeft === ticksLeft;

interface Course {
	x: number;
	y: number;
	/** 0..1023 */
	heading: number;
}

/** Place and direction `share` of the way from one state to the next. */
export function betweenStates(now: Course, before: Course, share: number) {
	const between = (from: number, to: number): number =>
		from + (to - from) * share;
	// The short way round.
	const turn = ((now.heading - before.heading + 1536) % 1024) - 512;
	const heading = (before.heading + turn * share) * TURN;
	return {
		x: between(before.x, now.x),
		y: between(before.y, now.y),
		sin: Math.sin(heading),
		cos: Math.cos(heading),
	};
}

/** Where the rafts are between two snapshots, `share` of the way from one to the next. */
export function raftPlaces(
	snapshot: Pick<Snapshot, "trade" | "buildings"> | null,
	previous: Pick<Snapshot, "trade"> | null,
	share: number,
	sizeOf: KindSize,
): RaftPlace[] {
	const rafts = snapshot?.trade?.rafts ?? [];
	return rafts.map((raft, i) => {
		const before =
			previous?.trade?.rafts.find(({ id }) => id === raft.id) ?? raft;
		const { x, y, sin, cos } = betweenStates(raft, before, share);
		const back = rafts.slice(0, i).some(isBeside(raft)) ? BEHIND : 0;
		return {
			owner: raft.owner,
			ware: raft.ware,
			amount: raft.amount,
			...offPier(
				raft.owner,
				x - sin * back,
				y - cos * back,
				snapshot?.buildings ?? [],
				sizeOf,
			),
			sin,
			cos,
		};
	});
}

export interface Rafts {
	/** `isStill`: they do not rock, for players who want less motion. */
	update(
		eye: Eye,
		seconds: number,
		places: readonly RaftPlace[],
		isStill: boolean,
		/** Goods at the landings, `height` in metres. */
		ashore: readonly (PilePlace & { height: number })[],
	): void;
}

export function createRafts(
	scene: Scene,
	material: StandardMaterial,
	shadows: ShadowGenerator,
	houses: Houses,
): Rafts {
	const make = (name: string, model: ModelMesh): Batch<"tint"> => {
		const mesh = createMesh(name, model, material, scene);
		mesh.receiveShadows = true;
		return new Batch(mesh, { tint: 4 }, 4).castShadows(shadows);
	};
	const hull = make("raft", raftModel());
	// Made when the first one sails: most matches see two or three wares.
	const cargo = new Map<Ware, Batch<"tint">>();
	const cargoOf = (ware: Ware): Batch<"tint"> => {
		const known = cargo.get(ware);
		if (known) return known;
		const batch = make(`cargo ${ware}`, cargoModel(ware));
		cargo.set(ware, batch);
		return batch;
	};
	for (const ware of WARES) {
		if (ware !== "coins" && ware !== "food" && ware !== "bread") cargoOf(ware);
	}

	return {
		update(eye, seconds, places, isStill, ashore) {
			hull.list.begin();
			for (const batch of cargo.values()) batch.list.begin();
			for (const { owner, ware, amount, x, y, sin, cos } of places) {
				const [px, pz] = [x * METERS_PER_TILE, y * METERS_PER_TILE];
				if (!sphereInView(eye, px, 1, pz, 12)) continue;
				const lift = isStill ? 0 : 0.03 * Math.sin(seconds * 0.8 + owner * 2);
				const put = (
					{ list }: Batch<"tint">,
					along: number,
					[r, g, b]: readonly [number, number, number],
				): void => {
					const slot = list.add();
					writePlacement(
						list.data.matrix,
						slot * 16,
						sin,
						cos,
						1,
						px + sin * along,
						lift,
						pz + cos * along,
					);
					list.data.tint.set([r, g, b, 1], slot * 4);
				};
				put(hull, 0, clothOf(owner, eye.distance, houses));
				for (const along of piles(amount)) put(cargoOf(ware), along, [1, 1, 1]);
			}
			for (const { ware, x, y, sin, cos, height } of ashore) {
				const [px, pz] = [x * METERS_PER_TILE, y * METERS_PER_TILE];
				if (!sphereInView(eye, px, height + 1, pz, 4)) continue;
				const { list } = cargoOf(ware);
				const slot = list.add();
				const at = height - DECK * PILE_SCALE;
				writePlacement(
					list.data.matrix,
					slot * 16,
					sin,
					cos,
					PILE_SCALE,
					px,
					at,
					pz,
				);
				list.data.tint.set([1, 1, 1, 1], slot * 4);
			}
			hull.upload();
			for (const batch of cargo.values()) batch.upload();
		},
	};
}
