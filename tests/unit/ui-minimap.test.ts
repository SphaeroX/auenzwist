import { describe, expect, it } from "vitest";
import { mapToTile, tileToMap } from "../../src/ui/minimap";

describe("minimap", () => {
	it("leads from a click to the tile and back", () => {
		const size = { width: 96, height: 96 };
		expect(mapToTile(size, 384, 192, 96)).toEqual({ x: 48, y: 24 });
		expect(tileToMap(size, 384, 48, 24)).toEqual({ x: 192, y: 96 });
	});

	it("never leaves the map", () => {
		const size = { width: 96, height: 96 };
		expect(mapToTile(size, 384, -20, 500)).toEqual({ x: 0, y: 96 });
	});
});
