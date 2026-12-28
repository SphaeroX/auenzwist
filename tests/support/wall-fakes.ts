/** Simulation and 3D view that also know walls. Pieces stand where a test puts them. */
import type {
	LineKind,
	LinePlan,
	Reason,
	Tile,
	WallPart,
	WallPartRules,
	WallPiece,
	Walls,
} from "../../src/sim/protocol";
import type { WallPreview } from "../../src/world/view";
import { goods } from "./state";
import { FakeWaySim, WayWorld } from "./way-fakes";

const rules = (
	cost: Parameters<typeof goods>[0],
	hp: number,
	seconds: number,
	heightMeters: number,
	hasCrown: boolean,
): WallPartRules => ({
	cost: goods(cost),
	hp,
	buildTicks: seconds * 10,
	heightMeters,
	hasCrown,
});

/** The values of the simulation; `sim-walls.test.ts` holds them. */
const PARTS: Record<WallPart, WallPartRules> = {
	palisade: rules({ wood: 4 }, 600, 2, 3, false),
	wall: rules({ stone: 28 }, 2400, 6, 5, true),
	palisadeGate: rules({ wood: 12 }, 450, 5, 3, false),
	gate: rules({ wood: 15, stone: 40 }, 1600, 10, 5, true),
	tower: rules({ wood: 10, stone: 60 }, 3200, 12, 8, true),
};

export const piece = (part: Partial<WallPiece> = {}): WallPiece => {
	const kind = part.part ?? "wall";
	return {
		id: 200,
		owner: 0,
		part: kind,
		stage: "intact",
		hp: PARTS[kind].hp,
		line: 1,
		isUp: true,
		becomes: null,
		readyTick: 0,
		mode: "automatic",
		state: "automatic",
		stairs: [],
		x: 30,
		y: 40,
		...part,
	};
};

/** Five pieces from (30, 40) to the east with ids from 200 on. */
export const row = (part: Partial<WallPiece> = {}): WallPiece[] =>
	[0, 1, 2, 3, 4].map((i) => piece({ ...part, id: 200 + i, x: 30 + i }));

export const wallsOf = (part: Partial<Walls> = {}): Walls => ({
	parts: PARTS,
	rules: {
		reachMeters: 6,
		coverPercent: 50,
		menPerPiece: 4,
		fallPercent: 50,
		mendPerGood: 40,
	},
	pieces: [],
	rubble: [],
	menOnTop: new Set(),
	...part,
});

export class FakeWallSim extends FakeWaySim {
	walls = wallsOf();
	lines: LineKind[] = [];
	locksIn = false;
	partAnswer: (part: "gate" | "tower", at: Tile) => Reason = () => "ok";
	private wallListener: ((walls: Walls) => void) | null = null;

	override async planLine(
		line: LineKind,
		from: Tile,
		to: Tile,
	): Promise<LinePlan> {
		this.lines.push(line);
		const plan = await super.planLine(line, from, to);
		if (line === "way") return plan;
		const one = this.walls.parts[line].cost;
		const count = plan.tiles.filter(({ spot }) => spot === "new").length;
		const cost = goods({ wood: one.wood * count, stone: one.stone * count });
		return { ...plan, cost, locksIn: this.locksIn };
	}
	async planPart(part: "gate" | "tower", at: Tile): Promise<Reason> {
		return this.partAnswer(part, at);
	}
	onWalls(listener: (walls: Walls) => void) {
		this.wallListener = listener;
		listener(this.walls);
		return () => {
			this.wallListener = null;
		};
	}
	changeWalls(part: Partial<Walls>) {
		this.walls = { ...this.walls, ...part };
		this.wallListener?.(this.walls);
	}
}

export class WallWorld extends WayWorld {
	wall: WallPreview | null = null;

	setWallPart(preview: WallPreview | null) {
		this.wall = preview;
	}
}
