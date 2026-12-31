/** House of the scribes: stone below, timbered above, a quill on its sign. Front to +z. */

import type { Architect } from "./building-models";
import * as part from "./building-parts";
import type { ModelBuilder, Surface } from "./model-builder";

const { OAK, OAK_DARK } = part;

const BOARD: Surface = { layer: "planks", color: [0.62, 0.5, 0.4] };
const FEATHER: Surface = { layer: "plain", color: [0.94, 0.91, 0.82] };
const PARCHMENT: Surface = { layer: "plain", color: [0.9, 0.83, 0.66] };
const GLASS: Surface = { layer: "plain", color: [0.34, 0.4, 0.4] };
const INK: Surface = { layer: "plain", color: [0.12, 0.13, 0.17] };

/** Wide window of small panes, before which a desk gets its light. */
function deskWindow(b: ModelBuilder, x: number, y: number): void {
	const [w, h] = [0.86, 0.86];
	b.box([x, y, 0.09], [w, h, 0.12], GLASS);
	for (const at of [-w / 2, 0, w / 2]) {
		b.box([x + at, y, 0.13], [0.07, h, 0.14], OAK);
	}
	b.box([x, y + 0.08, 0.13], [w, 0.05, 0.14], OAK);
	b.box([x, y + h / 2 + 0.04, 0.14], [w + 0.2, 0.1, 0.2], OAK_DARK);
	b.box([x, y - h / 2 - 0.05, 0.18], [w + 0.24, 0.1, 0.3], OAK);
}

/** Hangs from a beam at the wall, so that the street sees both sides. */
function sign(b: ModelBuilder, x: number, y: number): void {
	const out = 0.75;
	b.bar([x, y + 0.62, 0], [x, y + 0.62, 1.3], 0.05, 5, OAK_DARK);
	b.bar([x, y + 0.05, 0], [x, y + 0.58, 0.55], 0.04, 5, OAK_DARK);
	for (const at of [out - 0.32, out + 0.32]) {
		b.bar([x, y + 0.42, at], [x, y + 0.62, at], 0.015, 3, part.IRON);
	}
	b.box([x, y, out], [0.07, 0.86, 0.84], BOARD);
	for (const side of [-1, 1]) {
		const face = x + side * 0.05;
		const lean = { turn: [0.6, 0, 0] } as const;
		b.box([face, y + 0.06, out + 0.04], [0.03, 0.56, 0.17], FEATHER, {
			...lean,
			taper: 0.4,
		});
		b.box([face, y - 0.2, out - 0.14], [0.03, 0.26, 0.035], FEATHER, lean);
		b.box([face, y - 0.33, out - 0.21], [0.03, 0.1, 0.16], INK);
	}
}

/** Desk under the eaves with an open book, for days without rain. */
function desk(b: ModelBuilder): void {
	for (const side of [-0.42, 0.42]) {
		b.box([side, 0.35, 0], [0.09, 1.1, 0.5], OAK);
	}
	b.box([0, 0.98, 0], [1.05, 0.07, 0.66], part.PLANKS, { turn: [0.36, 0, 0] });
	for (const side of [-0.15, 0.15]) {
		b.box([side, 1.05, 0], [0.28, 0.05, 0.38], PARCHMENT, {
			turn: [0.36, 0, side * 0.5],
		});
	}
	b.box([0, 0.38, 0.66], [0.72, 0.07, 0.3], part.PLANKS);
	for (const side of [-0.28, 0.28]) {
		b.box([side, 0.08, 0.66], [0.08, 0.56, 0.24], OAK);
	}
}

export const scriptorium: Architect = (b, s, extras) => {
	const k = s / 8;
	const [width, depth] = [5.9 * k, 4.3 * k];
	const [floor, wall, rise, jetty] = [2.6, 4.7, 3.5, 0.24];
	const z = -0.9 * k;
	const roof = {
		width: width + 2 * jetty,
		depth: depth + 2 * jetty,
		eaves: wall,
		rise,
		surface: part.SHINGLE,
		overhang: 0.34,
	};
	b.at(0, 0, z, 0, () => {
		b.box(
			[0, (floor - part.FOUNDATION) / 2, 0],
			[width, floor + part.FOUNDATION, depth],
			part.RUBBLE,
			{ open: true },
		);
		b.box(
			[0, (floor + wall) / 2, 0],
			[roof.width, wall - floor, roof.depth],
			part.PLASTER,
		);
		part.eachWall(b, roof.width, roof.depth, (length) =>
			part.timberFrame(b, length, floor, wall),
		);
		part.gables(b, roof, part.PLASTER);
		part.gableRoof(b, roof);
		b.at(0, 0, depth / 2, 0, () => {
			part.doorAt(b, -0.55 * k, 0.3);
			part.windowAt(b, -2.05 * k, 1.55, 0.5, 0.6);
			part.windowAt(b, 1.95 * k, 1.55, 0.5, 0.6);
			sign(b, 0.65 * k, 1.75);
		});
		// The writing room looks to the light on three sides.
		b.at(0, 0, roof.depth / 2, 0, () => {
			for (const at of [-0.32, 0, 0.32]) {
				deskWindow(b, at * roof.width, floor + 1.32);
			}
		});
		for (const side of [-1, 1]) {
			b.at((side * roof.width) / 2, 0, 0, (side * Math.PI) / 2, () => {
				deskWindow(b, 0, floor + 1.32);
			});
		}
		part.chimney(b, 1.9 * k, -0.9 * k, wall + rise + 0.7, 0.7);
		extras.smoke.push([1.9 * k, wall + rise + 1, z - 0.9 * k]);
	});
	for (const share of [0.02, -0.34, 0.24]) {
		extras.fires.push([share * roof.width, wall + rise, z]);
	}
	b.at(2.1 * k, 0, 2.25 * k, -0.25, () => desk(b));
	part.barrel(b, -3.1 * k, 1.9 * k);
	part.crate(b, -2.3 * k, 1.95 * k, 0.6, 0.35);
};
