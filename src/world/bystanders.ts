/**
 * People who talk by the way below the castle, so that it looks lived in before the first
 * workers walk. Decoration only: they neither work nor can be chosen.
 */

import {
	type BuildingKind,
	type BuildingState,
	FIGURE,
	METERS_PER_TILE,
	type Snapshot,
	type StandingBuilding,
} from "../sim/protocol";
import { facing } from "./building-look";
import type { Ground } from "./ground";
import type { SizeOf } from "./wear";

export interface Bystander {
	/** Negative, so that it never equals the number of a real figure. */
	id: number;
	owner: number;
	/** Tiles. */
	x: number;
	y: number;
	/** Radians, 0 looks south, a quarter turn east. */
	yaw: number;
}

/** Tiles from the middle of the south wall: two groups in talk and one who waits. */
const PLACES = [
	[-2.35, 1.35, 1.3],
	[-1.95, 1.45, -1.5],
	[-2.15, 1.75, 3.0],
	[2.2, 1.7, 1.2],
	[2.62, 1.62, -1.9],
	[3.5, 0.9, 0.2],
] as const;
const GAP = 0.25;
/** So many own people make a castle look lived in without bystanders. */
const ENOUGH = 3;
/** Tiles to the next enemy squad; closer than this nobody stands about. */
const DANGER = 14;

export function bystanders(
	ground: Ground,
	buildings: readonly StandingBuilding[],
	sizeOf: SizeOf,
): Bystander[] {
	const people: Bystander[] = [];
	for (const castle of buildings) {
		if (castle.kind !== "castle") continue;
		const size = sizeOf(castle);
		for (const [index, [dx, dy, yaw]] of PLACES.entries()) {
			const x = castle.x + size / 2 + dx;
			const y = castle.y + size + dy;
			const blocked = buildings.some((building) => {
				const edge = sizeOf(building) + GAP;
				return (
					x > building.x - GAP &&
					x < building.x + edge &&
					y > building.y - GAP &&
					y < building.y + edge
				);
			});
			if (blocked || ground.terrainAt(x, y) !== "grass") continue;
			people.push({
				id: -1 - index - castle.owner * PLACES.length,
				owner: castle.owner,
				x,
				y,
				yaw,
			});
		}
	}
	return people;
}

interface Meeting {
	/** Metres from the middle of the plot to the right and to the front, then the yaw. */
	places: readonly (readonly [x: number, z: number, yaw: number])[];
	/** So many are there on any day; the others come for a feast. */
	daily: number;
}

const MEETINGS: Partial<Record<BuildingKind, Meeting>> = {
	market: {
		places: [
			[-1.6, -1.1, 2.6],
			[1.5, -2.1, 3.1],
			[2.2, 0.7, 1.9],
			[-1.7, 1.5, -1.1],
			[0.7, 2.7, 0.4],
		],
		daily: 4,
	},
	well: {
		places: [
			[-2.9, 2.3, 1.2],
			[-3.3, 1.2, 0.5],
		],
		daily: 2,
	},
	green: {
		places: [
			[-2.1, 0.6, 2.3],
			[-1.3, 1.6, -1],
			[1.9, 1.3, -2.2],
			[2.7, 0.3, -1.6],
			[0.6, 2.9, 0.2],
			[-3.2, 6.1, 3.1],
			[3.1, 5.3, 2.9],
		],
		daily: 2,
	},
};
/** Room for the numbers of the people below the castles. */
const FIRST_VISITOR = -100;
const MOST_VISITORS = 8;

const isMeeting = (building: StandingBuilding): building is BuildingState =>
	building.kind in MEETINGS;

/** People who fetch water or meet on the green, there as long as the building stands. */
export function visitors(
	ground: Ground,
	{ buildings, folk }: Pick<Snapshot, "buildings" | "folk">,
	sizeOf: (building: BuildingState) => number,
): Bystander[] {
	return buildings.filter(isMeeting).flatMap((building) => {
		const { id, kind, owner, progress, rotation } = building;
		const meeting = MEETINGS[kind];
		if (!meeting || progress < 1) return [];
		const size = sizeOf(building);
		const isFeast = (folk?.players[owner]?.feast.effectTicks ?? 0) > 0;
		const angle = facing(ground, kind, building.x, building.y, size, rotation);
		const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
		return meeting.places
			.slice(0, isFeast ? undefined : meeting.daily)
			.map(([x, z, yaw], i) => ({
				id: FIRST_VISITOR - id * MOST_VISITORS - i,
				owner,
				x: building.x + size / 2 + (cos * x + sin * z) / METERS_PER_TILE,
				y: building.y + size / 2 + (cos * z - sin * x) / METERS_PER_TILE,
				yaw: yaw + angle,
			}));
	});
}

/** True if the simulation shows residents by itself at the start of the match. */
export function hasResidents({
	figures,
	figureCount,
}: Pick<Snapshot, "figures" | "figureCount">): boolean {
	let residents = 0;
	for (let i = 0; i < figureCount; i++) {
		const at = i * FIGURE.stride;
		if (figures[at + FIGURE.owner] === 0 && figures[at + FIGURE.troop] === -1) {
			residents++;
		}
	}
	return residents >= ENOUGH;
}

/** Those with no enemy squad near them. */
export function undisturbed(
	people: readonly Bystander[],
	{ squads }: Pick<Snapshot, "squads">,
): readonly Bystander[] {
	return people.filter(({ owner, x, y }) =>
		squads.every(
			(squad) =>
				squad.owner === owner || Math.hypot(squad.x - x, squad.y - y) > DANGER,
		),
	);
}
