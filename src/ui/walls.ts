/** What the interface derives from the walls of the match. */
export { rulesOf } from "../sim/protocol";

import {
	type Bastions,
	FIGURE,
	GOODS,
	type Goods,
	HUMAN,
	rulesOf,
	type Snapshot,
	type Tile,
	UNITS_PER_TILE,
	type WallPart,
	type WallPiece,
	type Walls,
} from "../sim/protocol";
import { refundOf } from "./rules";

/** Parts that are set into a wall instead of being drawn. */
export type SetPart = "gate" | "postern" | "tower";

export const isPlain = (part: WallPart): boolean =>
	part === "palisade" || part === "wall";
export const isGate = (part: WallPart): boolean =>
	part === "gate" || part === "palisadeGate";

/** The pieces that are chosen and torn down together with one. */
export function lineOf(walls: Walls, piece: WallPiece): WallPiece[] {
	if (!isPlain(piece.part)) return [piece];
	return walls.pieces.filter(
		({ part, line, owner }) =>
			isPlain(part) && line === piece.line && owner === piece.owner,
	);
}

const distance = (piece: Tile, x: number, y: number) =>
	Math.hypot(piece.x + 0.5 - x, piece.y + 0.5 - y);

/** The own piece next to a point. */
export function nearestPiece(
	walls: Walls,
	x: number,
	y: number,
): WallPiece | undefined {
	const own = walls.pieces.filter(({ owner }) => owner === HUMAN);
	return own.reduce<WallPiece | undefined>(
		(best, piece) =>
			!best || distance(piece, x, y) < distance(best, x, y) ? piece : best,
		undefined,
	);
}

/** The next own piece from a tile in a direction, or none within a quarter turn. */
export function pieceTowards(
	walls: Walls,
	from: Tile,
	x: number,
	y: number,
): WallPiece | undefined {
	const length = Math.hypot(x, y) || 1;
	const [ux, uy] = [x / length, y / length];
	let best: WallPiece | undefined;
	let least = Number.POSITIVE_INFINITY;
	for (const piece of walls.pieces) {
		if (piece.owner !== HUMAN) continue;
		const [dx, dy] = [piece.x - from.x, piece.y - from.y];
		const along = dx * ux + dy * uy;
		const aside = Math.abs(dx * uy - dy * ux);
		if (along <= 0 || aside > along) continue;
		const effort = along + 2 * aside;
		if (effort < least) [best, least] = [piece, effort];
	}
	return best;
}

/** Whether the wall turns or ends here, where a tower helps most. */
export function isCorner(walls: Walls, { x, y, owner }: WallPiece): boolean {
	const has = (dx: number, dy: number) =>
		walls.pieces.some(
			(other) =>
				other.owner === owner && other.x === x + dx && other.y === y + dy,
		);
	const alongX = has(-1, 0) || has(1, 0);
	const alongY = has(0, -1) || has(0, 1);
	return alongX && alongY;
}

/** Whether the piece belongs to steps of tiles, over which the wall leads slantwise. */
export function isSlanting(walls: Walls, piece: WallPiece): boolean {
	return (
		isCorner(walls, piece) &&
		walls.pieces.some(
			(other) =>
				other.owner === piece.owner &&
				Math.abs(other.x - piece.x) + Math.abs(other.y - piece.y) === 1 &&
				isCorner(walls, other),
		)
	);
}

/**
 * Whether a gate or tower may be set into the piece, as far as the wall goes. The simulation
 * decides (`part_for` in `walls.rs`); this finds a place to begin.
 */
export function canCarry(
	walls: Walls,
	{ x, y, owner, part, isUp, becomes, isOutwall }: WallPiece,
	wanted: SetPart,
): boolean {
	if (!isUp || becomes || isOutwall || !isPlain(part)) return false;
	if (wanted === "tower") return part === "wall";
	if (wanted === "postern" && part !== "wall") return false;
	const has = (dx: number, dy: number) =>
		walls.pieces.some(
			(other) =>
				other.owner === owner && other.x === x + dx && other.y === y + dy,
		);
	const [west, east] = [has(-1, 0), has(1, 0)];
	const [north, south] = [has(0, -1), has(0, 1)];
	return west === east && north === south && west !== north;
}

/** Pieces of an outwork. */
const OUTWORK_PIECES = 4;

/** What comes back for pieces that go together, as the simulation counts it. */
export function wallRefund(
	walls: Walls,
	pieces: readonly WallPiece[],
	bastions?: Bastions,
): Goods {
	const none = (): Goods => ({ wood: 0, stone: 0, iron: 0, food: 0, coins: 0 });
	const [standing, sites] = [none(), none()];
	const add = (sum: Goods, cost: Goods) => {
		for (const good of GOODS) sum[good] += cost[good];
	};
	const isOutwork = bastions?.outworks.some(
		({ line }) => line === pieces[0]?.line,
	);
	for (const piece of pieces) {
		const hung = bastions?.hoardings.get(piece.id);
		if (bastions && hung) {
			add(hung.readyTicks > 0 ? sites : standing, bastions.hoarding.cost);
		}
		if (isOutwork) continue;
		add(piece.isUp ? standing : sites, rulesOf(walls, piece).cost);
		if (piece.becomes) add(sites, walls.parts[piece.becomes].cost);
	}
	const back = refundOf(standing, true);
	add(back, sites);
	if (bastions && isOutwork) {
		const { cost } = bastions.outwork;
		// A piece stays open while somebody stands in its place.
		for (const stands of [true, false]) {
			const count = pieces.filter(({ isUp }) => isUp === stands).length;
			const share = { ...cost };
			for (const good of GOODS) share[good] *= count / OUTWORK_PIECES;
			const part = refundOf(share, stands);
			for (const good of GOODS) part[good] = Math.floor(part[good]);
			add(back, part);
		}
	}
	return back;
}

export const isDamaged = (walls: Walls, piece: WallPiece) =>
	piece.isUp && piece.hp < rulesOf(walls, piece).hp;

/** Troop ids and squads of the men on a piece. */
export function menOn(
	{ menOnTop }: Walls,
	piece: Tile,
	{ figures, figureCount }: Snapshot,
): { count: number; troop: number | null } {
	let count = 0;
	let troop: number | null = null;
	for (let i = 0; i < figureCount; i++) {
		const at = i * FIGURE.stride;
		if (!menOnTop.has(figures[at + FIGURE.id] as number)) continue;
		const tile = (axis: "x" | "y") =>
			Math.floor((figures[at + FIGURE[axis]] as number) / UNITS_PER_TILE);
		if (tile("x") !== piece.x || tile("y") !== piece.y) continue;
		count += 1;
		troop ??= figures[at + FIGURE.troop] as number;
	}
	return { count, troop };
}

/** Whether men of a squad stand on a crown. */
export function isSquadOnTop(
	{ menOnTop }: Walls,
	squad: number,
	{ figures, figureCount }: Snapshot,
): boolean {
	if (menOnTop.size === 0) return false;
	for (let i = 0; i < figureCount; i++) {
		const at = i * FIGURE.stride;
		if (figures[at + FIGURE.squad] !== squad) continue;
		if (menOnTop.has(figures[at + FIGURE.id] as number)) return true;
	}
	return false;
}

/** Goals for several squads on one crown: neighbours along the wall, `gap` pieces apart. */
export function crownGoals(
	walls: Walls,
	from: WallPiece,
	count: number,
	gap: number,
): WallPiece[] {
	const key = ({ x, y }: Tile) => `${x} ${y}`;
	const crowns = new Map(
		walls.pieces
			.filter(
				(piece) =>
					piece.isUp &&
					piece.owner === from.owner &&
					rulesOf(walls, piece).hasCrown,
			)
			.map((piece) => [key(piece), piece] as const),
	);
	const steps = new Map([[key(from), 0]]);
	const row = [from];
	for (const { x, y } of row) {
		const far = steps.get(key({ x, y })) ?? 0;
		for (const [dx, dy] of [
			[1, 0],
			[-1, 0],
			[0, 1],
			[0, -1],
		] as const) {
			const next = crowns.get(key({ x: x + dx, y: y + dy }));
			if (!next || steps.has(key(next))) continue;
			steps.set(key(next), far + 1);
			row.push(next);
		}
	}
	const goals: WallPiece[] = [];
	for (const piece of row) {
		const isFree = goals.every(
			(goal) => Math.abs(goal.x - piece.x) + Math.abs(goal.y - piece.y) >= gap,
		);
		if (isFree) goals.push(piece);
		if (goals.length === count) break;
	}
	while (goals.length < count) goals.push(from);
	return goals;
}
