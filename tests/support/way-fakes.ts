/** Simulation and 3D view that also know ways. Lines run straight, along x first. */
import type {
	LineKind,
	LinePlan,
	Reason,
	Spot,
	Stretch,
	Tile,
	Ways,
} from "../../src/sim/protocol";
import type { HoverTarget, LinePreview } from "../../src/world/view";
import { FakeSim, FakeWorld } from "./fakes";
import { goods } from "./state";

export const stretch = (part: Partial<Stretch> = {}): Stretch => ({
	id: 70,
	owner: 0,
	line: "way",
	begunTick: 0,
	buildTicks: 50,
	tiles: [30, 31, 32, 33, 34].map((x) => ({ x, y: 40 })),
	...part,
});

export const waysOf = (part: Partial<Ways> = {}): Ways => ({
	pricePerTile: goods({ wood: 1 }),
	longest: 24,
	trails: [],
	stretches: [],
	...part,
});

export class FakeWaySim extends FakeSim {
	planned: [Tile, Tile][] = [];
	/** What a tile is. */
	spotAt: (tile: Tile) => Spot = () => "new";
	/** Why a plan with a blocked tile is refused. */
	refusal: Reason = "blocked";
	wood = 200;
	ways = waysOf();
	private wayListener: ((ways: Ways) => void) | null = null;

	async planLine(_line: LineKind, from: Tile, to: Tile): Promise<LinePlan> {
		this.planned.push([from, to]);
		const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
		const tiles = Array.from({ length: steps + 1 }, (_, i) => {
			const share = steps === 0 ? 0 : i / steps;
			const x = Math.round(from.x + (to.x - from.x) * share);
			const y = Math.round(from.y + (to.y - from.y) * share);
			return { x, y, spot: this.spotAt({ x, y }) };
		});
		const wood = tiles.filter(({ spot }) => spot === "new").length;
		const isBlocked = tiles.some(({ spot }) => spot === "blocked");
		const reason = isBlocked
			? this.refusal
			: wood === 0
				? "nothingToBuild"
				: wood > this.wood
					? "notEnoughGoods"
					: "ok";
		return { reason, cost: goods({ wood }), tiles };
	}

	onWays(listener: (ways: Ways) => void) {
		this.wayListener = listener;
		listener(this.ways);
		return () => {
			this.wayListener = null;
		};
	}

	change(part: Partial<Ways>) {
		this.ways = { ...this.ways, ...part };
		this.wayListener?.(this.ways);
	}
}

export class WayWorld extends FakeWorld {
	line: LinePreview | null = null;
	hovered: HoverTarget | null = null;

	setLine(line: LinePreview | null) {
		this.line = line;
	}
	setHover(target: HoverTarget | null) {
		this.hovered = target;
	}
}

/** Lets all answers of the simulation arrive. */
export const answers = async () => {
	for (let i = 0; i < 20; i++) await Promise.resolve();
};
