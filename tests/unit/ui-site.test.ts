import { describe, expect, it } from "vitest";
import { TERRAINS } from "../../src/sim/protocol";
import { siteTrouble } from "../../src/ui/site";
import { building, createMap, definitions } from "../support/state";

const map = createMap();
map.terrain.fill(TERRAINS.indexOf("grass"));
const sizeOf = (kind: string) =>
	definitions.buildings.find((b) => b.kind === kind)?.size ?? 0;
const house = building({ kind: "house", x: 20, y: 20 });
const at = (x: number, y: number) =>
	siteTrouble(map, [house], sizeOf, { kind: "woodcutter", x, y });

describe("trouble on a building site", () => {
	it("marks only the tiles that another building covers", () => {
		expect(at(21, 21)).toEqual({
			reason: "occupied",
			tiles: [true, true, true, true],
		});
		expect(at(19, 18)).toEqual({
			reason: "tooNear",
			tiles: [false, false, true, true],
		});
	});

	it("tells the missing lane from a covered tile", () => {
		// The house covers 20 and 21; 22 has to stay free.
		expect(at(22, 20)).toEqual({
			reason: "tooNear",
			tiles: [true, false, true, false],
		});
		expect(at(23, 20)).toBeNull();
	});

	it("names wood, rock and water", () => {
		const wild = { ...map, terrain: map.terrain.slice() };
		const put = (name: (typeof TERRAINS)[number]) => {
			wild.terrain[40 * map.width + 41] = TERRAINS.indexOf(name);
			return siteTrouble(wild, [], sizeOf, { kind: "house", x: 40, y: 40 });
		};
		const tiles = [false, true, false, false];
		expect(put("forest")).toEqual({ reason: "forest", tiles });
		expect(put("stone")).toEqual({ reason: "rock", tiles });
		expect(put("iron")).toEqual({ reason: "rock", tiles });
		expect(put("water")).toEqual({ reason: "water", tiles });
	});
});
