import { describe, expect, it } from "vitest";
import { TERRAINS } from "../../src/sim/protocol";
import { cropAt, layOutFields } from "../../src/world/fields";
import { createGround } from "../../src/world/ground";
import { layOutWays } from "../../src/world/ways";

/** A river down the middle with a bridge and two fords, open meadow on both sides. */
function wideMap() {
	const [width, height] = [96, 96];
	const terrain = new Uint8Array(width * height);
	for (let y = 0; y < height; y++) {
		for (let x = 46; x < 50; x++) {
			const kind =
				y === 48 ? "bridge" : y === 16 || y === 80 ? "ford" : "water";
			terrain[y * width + x] = TERRAINS.indexOf(kind);
		}
	}
	return {
		width,
		height,
		terrain,
		heights: new Float32Array((width + 1) * (height + 1)).fill(2),
		castles: [
			{ x: 20, y: 46 },
			{ x: 72, y: 46 },
		],
	};
}

describe("fields and trodden ways", () => {
	it("keep apart: nobody walks through the corn", () => {
		const ground = createGround(wideMap(), 4);
		const fields = layOutFields(ground, 4);
		expect(fields.length).toBeGreaterThanOrEqual(4);
		const points = layOutWays(ground, 4).flat();
		expect(points.length).toBeGreaterThan(100);
		const trampled = points.filter(({ x, y }) =>
			fields.some((field) => cropAt(field, x, y)),
		);
		expect(trampled).toEqual([]);
	});
});
