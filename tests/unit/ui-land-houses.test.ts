/** The banners on the drawn land, noted by a canvas that only listens. */
import { afterEach, expect, it, vi } from "vitest";
import type { Houses } from "../../src/sim/protocol";
import { paintSteps } from "../../src/ui/land-paint";
import type { LandPlan } from "../../src/ui/land-picture";
import { finish } from "../../src/world/steps";
import { createMap } from "../support/state";

afterEach(() => vi.unstubAllGlobals());

/** Made-up colors, each found again as `rgb(…)`. */
const COLORS: Record<string, string> = {
	"--house-garbenau": "#010203",
	"--house-sturmhut": "#040506",
	"--house-binsenfurt": "#070809",
	"--house-quendelstein": "#0a0b0c",
};
const NOTED: Record<string, string> = {
	"rgb(1 2 3)": "garbenau",
	"rgb(4 5 6)": "sturmhut",
	"rgb(7 8 9)": "binsenfurt",
	"rgb(10 11 12)": "quendelstein",
};

/** The houses whose colors are used, in the order of their first use. */
function painted(houses: Houses): string[] {
	const found = new Set<string>();
	const context = new Proxy({} as Record<string, unknown>, {
		get: (from, name: string) => {
			if (name === "createImageData" || name === "getImageData") {
				return (...sides: number[]) => {
					const [height = 1, width = 1] = sides.reverse();
					return { data: new Uint8ClampedArray(width * height * 4) };
				};
			}
			return from[name] ?? (() => undefined);
		},
		set: (from, name: string, value) => {
			from[name] = value;
			const house = NOTED[String(value)];
			if (house) found.add(house);
			return true;
		},
	});
	vi.stubGlobal("Path2D", function Path2D() {
		return new Proxy({}, { get: () => () => undefined });
	});
	vi.stubGlobal("document", {
		documentElement: {},
		createElement: () => ({ getContext: () => context }),
	});
	vi.stubGlobal("getComputedStyle", () => ({
		getPropertyValue: (token: string) => COLORS[token] ?? "#ffffff",
	}));
	const empty = new Proxy({} as LandPlan, { get: () => [] });
	const map = createMap();
	finish(paintSteps(map, map.castles, empty, houses));
	return [...found].sort();
}

it("the castles on the drawn land fly the colors of the houses of the match", () => {
	expect(painted({ own: "quendelstein", foe: "garbenau" })).toEqual([
		"garbenau",
		"quendelstein",
	]);
	expect(painted({ own: "binsenfurt", foe: "sturmhut" })).toEqual([
		"binsenfurt",
		"sturmhut",
	]);
});
