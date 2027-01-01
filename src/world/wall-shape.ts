/**
 * Course of walls over their tiles: which way each piece runs, where it bends and which side
 * looks at the enemy. Without 3D, in tiles.
 */

import type { Tile, WallPart, WallSide } from "../sim/protocol";
import type { WayPoint } from "./ways";

/** An outwall is no part of the high wall behind it. */
export type NodePart = WallPart | "outwall";

export interface WallNode extends Tile {
	part: NodePart;
	owner: number;
	/** Where men get up: that side is the inner one. */
	stairs: readonly WallSide[];
}

/** A straight piece. Its outside is on the right of the way from `from` to `to`, seen from above. */
export interface Run {
	from: WayPoint;
	to: WayPoint;
}

/** Bend between two runs. */
export interface Joint extends WayPoint {
	/** Unit vector to the outside. */
	out: WayPoint;
}

export interface WallShape {
	node: WallNode;
	/** A corner is a pillar in the middle of the tile, its runs are the short arms beside it. */
	kind: "run" | "corner" | "gate" | "tower";
	runs: Run[];
	joints: Joint[];
	/** Free sides of a corner. */
	sides: { way: WayPoint; isOuter: boolean }[];
	/** By run of a corner: the crown goes on there, so that nothing may stand on that edge. */
	bare: { outer: boolean; inner: boolean }[];
	/** Middle of four tiles in a square, where their crowns leave a gap. */
	floor: WayPoint | null;
	/** Direction to the inner side of the first run. */
	inner: WayPoint;
	/** One of four pieces in a square that stand alone, as an outwork. */
	isBlock?: true;
}

/** East, south, west, north: the opposite one is two further. */
const WAYS: readonly WayPoint[] = [
	{ x: 1, y: 0 },
	{ x: 0, y: 1 },
	{ x: -1, y: 0 },
	{ x: 0, y: -1 },
];
const WAY_OF: Record<WallSide, number> = {
	east: 0,
	south: 1,
	west: 2,
	north: 3,
};
const wayAt = (way: number): WayPoint => WAYS[way % 4] as WayPoint;
const isAcross = (a: number, b: number): boolean => (a + b) % 2 === 1;

const PILLARS: readonly NodePart[] = ["wall"];

interface Spot {
	node: WallNode;
	/** Ways to neighbours. */
	arms: number[];
	/** Neighbour by way. */
	next: (Spot | undefined)[];
	/** Way to the inner side by arm. */
	inner: (number | undefined)[];
	isBlock?: true;
}

/** The inner side of another arm of a tile, when that of the arm `known` is clear. */
function innerOf(known: number, inner: number, arm: number): number {
	if (!isAcross(known, arm)) return inner;
	return arm === inner ? known : (known + 2) % 4;
}

/** Goes on along the wall from an arm whose inner side is clear. */
function spread(first: Spot, arm: number, inner: number): void {
	first.inner[arm] = inner;
	const open: [Spot, number][] = [[first, arm]];
	for (const [spot, known] of open) {
		const side = spot.inner[known] as number;
		for (const other of spot.arms) {
			if (spot.inner[other] === undefined) {
				spot.inner[other] = innerOf(known, side, other);
			}
			const next = spot.next[other];
			const back = (other + 2) % 4;
			if (!next || next.inner[back] !== undefined) continue;
			next.inner[back] = spot.inner[other];
			open.push([next, back]);
		}
	}
}

function connected(first: Spot, seen: Set<Spot>): Spot[] {
	const wall = [first];
	seen.add(first);
	for (const { next } of wall) {
		for (const spot of next) {
			if (!spot || seen.has(spot)) continue;
			seen.add(spot);
			wall.push(spot);
		}
	}
	return wall;
}

/** Finds out where the inside of one wall is. */
function settle(wall: readonly Spot[], home: Tile | undefined): void {
	const isBlock =
		wall.length === 4 &&
		wall.every((spot) => spot.node.part === "wall" && isStep(spot));
	if (isBlock) for (const spot of wall) spot.isBlock = true;
	// Of a block all four sides look at the enemy, also those where men get up.
	for (const spot of isBlock ? [] : wall) {
		for (const side of spot.node.stairs) {
			const inner = WAY_OF[side];
			const arm = spot.arms.find((way) => isAcross(way, inner));
			if (arm === undefined) continue;
			// A gate and a piece next to rubble let men up from both sides.
			const isBoth = spot.node.stairs.some(
				(other) => WAY_OF[other] === (inner + 2) % 4,
			);
			if (isBoth) continue;
			spread(spot, arm, inner);
			return;
		}
	}
	const ends = wall.reduce((sum, { arms }) => sum + arms.length, 0);
	if (ends >= 2 * wall.length && wall.length > 3) {
		// A ring: on its northern edge the inside lies south.
		const north = wall.reduce((a, b) => (b.node.y < a.node.y ? b : a));
		const arm = north.arms.find((way) => isAcross(way, 1));
		if (arm !== undefined) {
			spread(north, arm, 1);
			return;
		}
	}
	const far = ({ node }: Spot) =>
		home ? Math.hypot(node.x - home.x, node.y - home.y) : 0;
	const spot = wall.reduce((a, b) => (far(b) < far(a) ? b : a));
	const arm = spot.arms[0] ?? 0;
	const way = wayAt(arm + 1);
	const isHome =
		home && (home.x - spot.node.x) * way.x + (home.y - spot.node.y) * way.y > 0;
	spread(spot, arm, (arm + (isHome ? 1 : 3)) % 4);
}

/** Rubble lets men down as well, but nobody built stairs there. */
export function builtStairs(
	{ x, y, stairs }: Pick<WallNode, "x" | "y" | "stairs">,
	rubble: readonly Tile[],
): WallSide[] {
	return stairs.filter((side) => {
		const way = wayAt(WAY_OF[side]);
		return !rubble.some((tile) => tile.x === x + way.x && tile.y === y + way.y);
	});
}

const isStep = ({ arms }: Spot): boolean =>
	arms.length === 2 && isAcross(arms[0] as number, arms[1] as number);

/** Whether the wall goes on diagonally through two such corners. */
function isDiagonal(spot: Spot): boolean {
	const [a, b] = spot.arms as [number, number];
	const goesOn = (arm: number, other: number): boolean => {
		const next = spot.next[arm];
		return !!next && isStep(next) && next.arms.includes((other + 2) % 4);
	};
	return goesOn(a, b) || goesOn(b, a);
}

/** Without a walk: it bends without a pillar. */
const isThin = ({ part }: WallNode): boolean =>
	part === "palisade" || part === "outwall";
const isWood = ({ part }: WallNode): boolean => part.startsWith("palisade");
/** From the edge of a tile into the face of a stone wall on the next one, in tiles. */
const INTO_STONE = 0.2;
/** How far a piece runs from the middle of its tile. */
function reach({ node, next }: Spot, way: number): number {
	const other = next[way];
	const ends = isWood(node) && other && !isWood(other.node);
	// Another wall that goes on in the same line is met at the edge.
	return ends && !other.arms.includes(way) ? 0.5 + INTO_STONE : 0.5;
}

const middleOf = ({ x, y }: Tile): WayPoint => ({ x: x + 0.5, y: y + 0.5 });
const along = (from: WayPoint, way: WayPoint, far: number): WayPoint => ({
	x: from.x + way.x * far,
	y: from.y + way.y * far,
});
/** Puts the ends in the order in which the outside lies right. */
function runOf(from: WayPoint, to: WayPoint, inner: WayPoint): Run {
	const out = -(to.y - from.y) * inner.x + (to.x - from.x) * inner.y;
	return out < 0 ? { from, to } : { from: to, to: from };
}

/** Whether a piece runs diagonally through its tile. */
const cuts = (spot: Spot): boolean =>
	isStep(spot) &&
	(isThin(spot.node) || (PILLARS.includes(spot.node.part) && isDiagonal(spot)));

/** Whether plain stone walls stand on both ways from a tile and on the tile between them. */
function isInSquare({ next }: Spot, way: number, other: number): boolean {
	const [a, b] = [next[way], next[other]];
	return [a, b, a?.next[other]].every(
		(spot) => spot && PILLARS.includes(spot.node.part),
	);
}

function shapeOf(spot: Spot): WallShape {
	const { node, arms } = spot;
	const middle = middleOf(node);
	const arm = arms[0] ?? 0;
	const inner = wayAt(spot.inner[arm] ?? 1);
	const shape: WallShape = {
		node,
		kind: "run",
		runs: [],
		joints: [],
		sides: [],
		bare: [],
		floor: null,
		inner,
	};
	const isStraight = arms.every((way) => !isAcross(way, arm));
	if (node.part === "tower") {
		shape.kind = "tower";
		return shape;
	}
	if (isStraight || node.part === "gate" || node.part === "palisadeGate") {
		if (node.part === "gate" || node.part === "palisadeGate") {
			shape.kind = "gate";
		}
		const way = wayAt(arm);
		shape.runs = [
			runOf(
				along(middle, way, -reach(spot, (arm + 2) % 4)),
				along(middle, way, reach(spot, arm)),
				inner,
			),
		];
		return shape;
	}
	if (cuts(spot)) {
		const [a, b] = [wayAt(arm), wayAt(arms[1] as number)];
		const between = {
			x: (a.x + b.x) / Math.SQRT2,
			y: (a.y + b.y) / Math.SQRT2,
		};
		const isInside = spot.inner[arm] === arms[1];
		shape.inner = isInside ? between : { x: -between.x + 0, y: -between.y + 0 };
		const ends = [
			along(middle, a, reach(spot, arm)),
			along(middle, b, reach(spot, arms[1] as number)),
		] as const;
		shape.runs = [runOf(...ends, shape.inner)];
		for (const [i, end] of ends.entries()) {
			const way = arms[i] as number;
			const next = spot.next[way];
			// The next one goes on in the same direction.
			if (
				!next ||
				reach(spot, way) > 0.5 ||
				(cuts(next) && next.arms.includes(((arms[1 - i] as number) + 2) % 4))
			)
				continue;
			const other = wayAt(spot.inner[way] ?? 1);
			const out = {
				x: -(shape.inner.x + other.x),
				y: -(shape.inner.y + other.y),
			};
			const length = Math.hypot(out.x, out.y) || 1;
			shape.joints.push({
				...end,
				out: { x: out.x / length, y: out.y / length },
			});
		}
		return shape;
	}
	if (isThin(node)) {
		shape.runs = arms.map((way) =>
			runOf(
				middle,
				along(middle, wayAt(way), reach(spot, way)),
				wayAt(spot.inner[way] ?? 1),
			),
		);
		return shape;
	}
	shape.kind = "corner";
	if (spot.isBlock) shape.isBlock = true;
	shape.runs = arms.map((way) =>
		runOf(middle, along(middle, wayAt(way), 0.5), wayAt(spot.inner[way] ?? 1)),
	);
	shape.bare = arms.map((way) => {
		const side = spot.inner[way] ?? 1;
		return {
			outer: isInSquare(spot, way, (side + 2) % 4),
			inner: isInSquare(spot, way, side),
		};
	});
	// Of the four tiles the north-western one brings the floor.
	if (isInSquare(spot, 0, 1)) shape.floor = { x: node.x + 1, y: node.y + 1 };
	for (let way = 0; way < 4; way++) {
		if (arms.includes(way)) continue;
		const beside = arms.find((other) => isAcross(other, way)) as number;
		shape.sides.push({ way: wayAt(way), isOuter: spot.inner[beside] !== way });
	}
	return shape;
}

/** `homes` are the castles by owner. The shapes keep the order of the pieces. */
export function shapeWalls(
	nodes: readonly WallNode[],
	homes: readonly Tile[],
): WallShape[] {
	const spots = nodes.map(
		(node): Spot => ({ node, arms: [], next: [], inner: [] }),
	);
	const key = (x: number, y: number) => y * 4096 + x;
	const places = new Map(
		spots.map((spot) => [key(spot.node.x, spot.node.y), spot] as const),
	);
	for (const spot of spots) {
		for (const [way, { x, y }] of WAYS.entries()) {
			const next = places.get(key(spot.node.x + x, spot.node.y + y));
			if (!next || next.node.owner !== spot.node.owner) continue;
			const isLow = next.node.part === "outwall";
			if (isLow !== (spot.node.part === "outwall")) continue;
			spot.next[way] = next;
		}
		const isStoneBeside = spot.next.some((next) => next && !isWood(next.node));
		for (let way = 0; way < 4; way++) {
			const next = spot.next[way];
			if (!next) continue;
			// A palisade only leans on a stone wall, which goes on as if it were not there.
			if (!isWood(spot.node) && isWood(next.node) && isStoneBeside) {
				spot.next[way] = undefined;
			} else {
				spot.arms.push(way);
			}
		}
	}
	const seen = new Set<Spot>();
	for (const spot of spots) {
		if (seen.has(spot)) continue;
		settle(connected(spot, seen), homes[spot.node.owner]);
	}
	return spots.map(shapeOf);
}
