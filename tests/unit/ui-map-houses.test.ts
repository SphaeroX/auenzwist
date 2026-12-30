/** What the map paints for the two houses, noted by a canvas that only listens. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { drawMap } from "../../src/ui/minimap";
import {
	building,
	castles,
	createMap,
	snapshot,
	squad,
} from "../support/state";

afterEach(() => vi.unstubAllGlobals());

/** `owner` of the one piece of gear. Order of the painted things: colors of fills and edges, and names of pictures. */
function painted(owner = 0): string[] {
	const list: string[] = [];
	const known: Record<string, unknown> = {
		measureText: () => ({ width: 40 }),
		fillRect: () => list.push(`plot ${known.fillStyle} ${known.strokeStyle}`),
		fill: () => list.push(`mark ${known.fillStyle} ${known.strokeStyle}`),
		stroke: () => list.push(`line ${known.strokeStyle}`),
		drawImage: (image: { name: string }) => list.push(image.name),
	};
	const context = new Proxy(known, {
		get: (from, name: string) => from[name] ?? (() => undefined),
		set: (from, name: string, value) => {
			from[name] = value;
			return true;
		},
	});
	vi.stubGlobal("window", { devicePixelRatio: 1 });
	vi.stubGlobal("document", { documentElement: {} });
	vi.stubGlobal("getComputedStyle", () => ({
		getPropertyValue: (token: string) => token,
	}));
	const crest = (name: string) => ({
		name,
		complete: true,
		naturalWidth: 240,
		naturalHeight: 280,
	});
	const canvas = { clientWidth: 448, width: 448, getContext: () => context };
	drawMap(
		canvas as unknown as HTMLCanvasElement,
		{ name: "land" } as unknown as HTMLCanvasElement,
		createMap(),
		{
			snapshot: snapshot({
				buildings: [
					...castles,
					building({ id: 10 }),
					building({ id: 11, owner: 1 }),
				],
				squads: [squad({ id: 50 }), squad({ id: 60, owner: 1 })],
			}),
			sizeOf: () => 2,
			selectedSquads: new Set(),
			groups: [],
			riverName: null,
			houses: { own: "quendelstein", foe: "garbenau" },
			crests: [
				crest("own crest"),
				crest("other crest"),
			] as unknown as HTMLImageElement[],
			gear: [{ x: 30, y: 30, owner }],
			view: [],
			marker: null,
		},
	);
	return list;
}

describe("the houses on the map", () => {
	it("have their own colors, the light one with a dark edge", () => {
		const list = painted();
		for (const what of ["plot", "mark"]) {
			expect(list).toContain(`${what} --house-quendelstein --ink`);
			expect(list).toContain(`${what} --house-garbenau --parchment-100`);
		}
	});

	it("show their crests above all buildings", () => {
		const list = painted();
		const last = list.findLastIndex((one) => one.startsWith("plot"));
		expect(list.indexOf("own crest")).toBeGreaterThan(last);
		expect(list.indexOf("other crest")).toBeGreaterThan(last);
	});

	it("give their gear a frame in their color", () => {
		for (const [owner, edge, fill] of [
			[0, "--ink", "--house-quendelstein"],
			[1, "--parchment-100", "--house-garbenau"],
		] as const) {
			const list = painted(owner);
			const at = list.indexOf(`line ${fill}`);
			expect(at, fill).toBeGreaterThan(0);
			expect(list[at - 1]).toBe(`line ${edge}`);
		}
	});
});
