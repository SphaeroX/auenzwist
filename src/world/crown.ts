/**
 * Men on walls: how high they stand and where on the walk. The simulation knows only their
 * tile, the picture leads them up, along and down again.
 */

import { rulesOf, type Tile, type WallSide, type Walls } from "../sim/protocol";
import type { FigureTracker } from "./figure-tracker";
import { clamp } from "./noise";
import { type Station, TO_WALL } from "./siege-motion";
import { type Run, shapeWalls, type WallShape } from "./wall-shape";

/** Metres per second on the stairs and in a fall. */
const CLIMB = 4.5;
const FALL = 9;
/** Metres per second on a ladder: a man in mail needs both hands. */
const ON_LADDER = 1.9;
/** Tiles per second to the place on the walk, and to a grip of siege gear. */
const SLIDE = 0.8;
const TO_GRIP = 1.7;
/** Tiles per second of men who come down for a sally: they catch up with their squad. */
const RUN = 2;
/** Tiles from the middle of a gate to its inner face, where men come down. */
const TO_FACE = 0.5;
/** Tiles from the foot of a ladder to where a man stands on it, below and above. */
const RUNGS = { low: 0.16, high: 0.58 } as const;
/** Room on the walk from its middle line to the outside and to the inside, in tiles. */
const TO_PARAPET = 0.17;
const TO_RAIL = 0.24;

interface Deck {
	shape: WallShape;
	height: number;
}

type Heights = { heightAt(x: number, y: number): number };
type Men = Pick<
	FigureTracker,
	"slots" | "alive" | "id" | "owner" | "x" | "y" | "squad" | "fallen"
>;

/** A ladder that stands: its foot in tiles, and on which side of the wall. */
export interface Leaning {
	x: number;
	y: number;
	side: WallSide;
	owner: number;
}

export interface Crown {
	/** By slot of the figures: metres above the ground, and tiles aside of its place. */
	readonly lift: Float32Array;
	readonly shiftX: Float32Array;
	readonly shiftY: Float32Array;
	/** By id of the figure: men who serve gear stand there. */
	stations: ReadonlyMap<number, Station>;
	ladders: readonly Leaning[];
	/** Height above the water where men stand on the wall of this tile. */
	topAt(x: number, y: number): number | null;
	/** Whether this man is on a ladder. */
	climbs(id: number): boolean;
	/** Whether men who came down from the wall are on their way through this gate. */
	passes(x: number, y: number): boolean;
	setWalls(walls: Walls, homes: readonly Tile[]): void;
	update(seconds: number, figures: Men): void;
	/** Mean height of the men of a squad above the ground. */
	ofSquad(id: number): number;
}

/**
 * A man who steps from the crown of a gate into the field. The simulation has him outside at
 * once; in the picture he takes the stairs in the yard and runs through the gate.
 */
interface Sally extends Tile {
	gate: WallShape["node"];
	/** Where he comes down. */
	yard: Tile;
	/** What is left of the way through the gate. */
	way: Tile[];
}

/** Height of the ground along a run, which its foot follows. */
export function heightOn(
	ground: Heights,
	{ from, to }: Run,
	share: number,
): number {
	const low = ground.heightAt(from.x, from.y);
	return low + (ground.heightAt(to.x, to.y) - low) * share;
}

export function createCrown(ground: Heights): Crown {
	const decks = new Map<number, Deck>();
	let onTop: ReadonlySet<number> = new Set();
	const squads = new Map<number, { sum: number; count: number }>();
	const key = (x: number, y: number) => Math.floor(y) * 4096 + Math.floor(x);
	const spot = { x: 0, y: 0, height: 0 };
	const tops = new Map<number, number>();
	/** The ladder each man is on. He stays on it until he is up. */
	const climbing = new Map<number, Leaning>();
	/** Tile of the crown each man was last on, and where the picture last showed him. */
	const lastDeck = new Map<number, Tile & { deck: number }>();
	const sallies = new Map<number, Sally>();

	const count = (squad: number, lift: number): void => {
		const known = squads.get(squad) ?? { sum: 0, count: 0 };
		squads.set(squad, { sum: known.sum + lift, count: known.count + 1 });
	};

	/** Where a man of this tile stands on its crown. */
	const place = ({ shape, height }: Deck, x: number, y: number): void => {
		spot.x = x;
		spot.y = y;
		const { node, runs, kind } = shape;
		const run = runs[0];
		if (kind === "tower" || kind === "corner" || !run) {
			spot.height = ground.heightAt(node.x + 0.5, node.y + 0.5) + height;
			return;
		}
		const { from, to } = run;
		const [dx, dy] = [to.x - from.x, to.y - from.y];
		const length = Math.hypot(dx, dy);
		const [ux, uy] = [dx / length, dy / length];
		const isAslant = ux !== 0 && uy !== 0;
		const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
		// A diagonal piece lies beside the middle of its tile, his place in the row stays.
		const origin = isAslant ? { x: node.x + 0.5, y: node.y + 0.5 } : middle;
		const [rx, ry] = [x - origin.x, y - origin.y];
		const along = clamp(rx * ux + ry * uy, -length / 2, length / 2);
		const out = clamp(-rx * uy + ry * ux, -TO_RAIL, TO_PARAPET);
		spot.x = middle.x + ux * along - uy * out;
		spot.y = middle.y + uy * along + ux * out;
		spot.height = heightOn(ground, run, along / length + 0.5) + height;
	};

	const ladderAt = (x: number, y: number, owner: number) =>
		crown.ladders.find((ladder) => {
			const [dx, dy] = TO_WALL[ladder.side];
			const isHere = key(ladder.x + dx, ladder.y + dy) === key(x, y);
			return isHere && ladder.owner === owner;
		});

	const stillLeans = ({ x, y, owner }: Leaning) =>
		crown.ladders.some(
			(one) => one.x === x && one.y === y && one.owner === owner,
		);

	/** Whether a place lies outside the wall of this gate. */
	const isOutside = ({ node, inner }: WallShape, x: number, y: number) =>
		(x - node.x - 0.5) * inner.x + (y - node.y - 0.5) * inner.y < -0.3;

	/** Begins when somebody is no longer on the crown, but already before the gate. */
	const sallyOf = (
		id: number,
		owner: number,
		x: number,
		y: number,
	): Sally | undefined => {
		const last = lastDeck.get(id);
		const deck = last && decks.get(last.deck);
		if (!deck || deck.shape.node.owner !== owner) return undefined;
		const near = [deck.shape];
		for (const [dx, dy] of Object.values(TO_WALL)) {
			const { node } = deck.shape;
			const beside = decks.get(key(node.x + dx, node.y + dy));
			if (beside) near.push(beside.shape);
		}
		const gate = near.find(({ kind }) => kind === "gate");
		if (!gate || !isOutside(gate, x, y)) return undefined;
		const { node, inner } = gate;
		const inward = (tiles: number): Tile => ({
			x: node.x + 0.5 + inner.x * tiles,
			y: node.y + 0.5 + inner.y * tiles,
		});
		return {
			x: last.x,
			y: last.y,
			gate: node,
			yard: inward(TO_FACE),
			way: [inward(0), inward(-TO_FACE)],
		};
	};

	/** One step of a sally: down in the yard, through the gate, on to where he belongs. */
	const runOut = (
		sally: Sally,
		lift: number,
		to: Tile,
		seconds: number,
	): { lift: number; isDone: boolean } => {
		const walk = (goal: Tile, pace: number): boolean => {
			const [dx, dy] = [goal.x - sally.x, goal.y - sally.y];
			const far = Math.hypot(dx, dy);
			const share = far > pace * seconds ? (pace * seconds) / far : 1;
			sally.x += dx * share;
			sally.y += dy * share;
			return share === 1;
		};
		if (lift > 0) {
			// Over the edge of the walk first, then down.
			const isThere = walk(sally.yard, RUN);
			return {
				lift: isThere ? Math.max(0, lift - CLIMB * seconds) : lift,
				isDone: false,
			};
		}
		const [next] = sally.way;
		if (next) {
			if (walk(next, RUN)) sally.way.shift();
			return { lift, isDone: false };
		}
		return { lift, isDone: walk(to, RUN) };
	};

	const forget = (id: number): void => {
		climbing.delete(id);
		lastDeck.delete(id);
		sallies.delete(id);
	};

	const crown = {
		stations: new Map() as ReadonlyMap<number, Station>,
		ladders: [] as readonly Leaning[],
		topAt: (x: number, y: number) => tops.get(key(x, y)) ?? null,
		climbs: (id: number) => climbing.has(id),
		passes: (x: number, y: number) =>
			[...sallies.values()].some(
				({ gate, ...at }) =>
					gate.x === x &&
					gate.y === y &&
					Math.hypot(at.x - x - 0.5, at.y - y - 0.5) < 0.85,
			),
		lift: new Float32Array(64),
		shiftX: new Float32Array(64),
		shiftY: new Float32Array(64),
		ids: new Int32Array(64),
		setWalls(walls: Walls, homes: readonly Tile[]) {
			decks.clear();
			onTop = walls.menOnTop;
			// An outwall stands for itself and bears nobody.
			const standing = walls.pieces.filter(
				({ isUp, isOutwall }) => isUp && !isOutwall,
			);
			for (const [i, shape] of shapeWalls(standing, homes).entries()) {
				const { x, y } = shape.node;
				const piece = standing[i];
				if (!piece) continue;
				const { hasCrown, heightMeters } = rulesOf(walls, piece);
				if (hasCrown) decks.set(key(x, y), { shape, height: heightMeters });
			}
		},
		update(seconds: number, figures: Men) {
			const { slots } = figures;
			if (crown.lift.length < slots) {
				const size = Math.max(slots, crown.lift.length * 2);
				const grow = (old: Float32Array) => {
					const larger = new Float32Array(size);
					larger.set(old);
					return larger;
				};
				crown.lift = grow(crown.lift);
				crown.shiftX = grow(crown.shiftX);
				crown.shiftY = grow(crown.shiftY);
				const ids = new Int32Array(size);
				ids.set(crown.ids);
				crown.ids = ids;
			}
			squads.clear();
			tops.clear();
			for (let slot = 0; slot < slots; slot++) {
				if (!figures.alive[slot]) continue;
				const id = figures.id[slot] as number;
				if (crown.ids[slot] !== id) {
					forget(crown.ids[slot] as number);
					crown.ids[slot] = id;
					crown.lift[slot] = crown.shiftX[slot] = crown.shiftY[slot] = 0;
				}
				const x = figures.x[slot] as number;
				const y = figures.y[slot] as number;
				let lift = crown.lift[slot] as number;
				const isDead = (figures.fallen[slot] as number) > 0;
				const deck =
					onTop.has(id) || (isDead && lift > 0)
						? decks.get(key(x, y))
						: undefined;
				let goal = 0;
				let [sx, sy] = [0, 0];
				if (deck) {
					place(deck, x, y);
					goal = spot.height - ground.heightAt(x, y);
					[sx, sy] = [spot.x - x, spot.y - y];
				}
				const owner = figures.owner[slot] as number;
				if (deck) {
					const last = lastDeck.get(id);
					if (last) last.deck = key(x, y);
					else lastDeck.set(id, { deck: key(x, y), x, y });
					sallies.delete(id);
				} else if (isDead || lift === 0) {
					lastDeck.delete(id);
				} else if (!sallies.has(id)) {
					const sally = sallyOf(id, owner, x, y);
					if (sally) sallies.set(id, sally);
				}
				if (isDead) sallies.delete(id);
				const sally = sallies.get(id);
				if (sally) {
					climbing.delete(id);
					const step = runOut(sally, lift, { x, y }, seconds);
					crown.lift[slot] = step.lift;
					crown.shiftX[slot] = sally.x - x;
					crown.shiftY[slot] = sally.y - y;
					if (step.isDone) sallies.delete(id);
					if (step.lift > 0) count(figures.squad[slot] as number, step.lift);
					continue;
				}
				// He may already belong on another tile while he is still on the rungs.
				const known = climbing.get(id);
				const isOnWay = deck !== undefined && lift < goal - 0.1;
				const ladder = !isOnWay
					? undefined
					: known && stillLeans(known)
						? known
						: lift < 0.3
							? ladderAt(x, y, owner)
							: undefined;
				if (ladder) climbing.set(id, ladder);
				else climbing.delete(id);
				const pace = ladder ? ON_LADDER : CLIMB;
				lift += clamp(goal - lift, -FALL * seconds, pace * seconds);
				crown.lift[slot] = lift;
				if (deck && lift > goal - 0.5) tops.set(key(x, y), spot.height);
				if (ladder) {
					const [dx, dy] = TO_WALL[ladder.side];
					const share = lift / goal;
					const far = RUNGS.low + (RUNGS.high - RUNGS.low) * share;
					crown.shiftX[slot] = ladder.x + dx * far - x;
					crown.shiftY[slot] = ladder.y + dy * far - y;
					count(figures.squad[slot] as number, lift);
					continue;
				}
				const station = deck || isDead ? undefined : crown.stations.get(id);
				if (station) [sx, sy] = [station.x - x, station.y - y];
				const slide = (station ? TO_GRIP : SLIDE) * seconds;
				const slideTo = (shift: Float32Array, to: number) => {
					const now = shift[slot] as number;
					shift[slot] = now + clamp(to - now, -slide, slide);
				};
				slideTo(crown.shiftX, sx);
				slideTo(crown.shiftY, sy);
				if (lift === 0) continue;
				const last = lastDeck.get(id);
				if (last) {
					last.x = x + (crown.shiftX[slot] as number);
					last.y = y + (crown.shiftY[slot] as number);
				}
				count(figures.squad[slot] as number, lift);
			}
		},
		ofSquad(id: number) {
			const squad = squads.get(id);
			return squad ? squad.sum / squad.count : 0;
		},
	};
	return crown;
}
