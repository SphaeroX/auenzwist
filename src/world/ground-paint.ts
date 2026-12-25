/** Picture of the whole ground from above: meadow, forest floor, banks, fields. */

import { TERRAINS } from "../sim/protocol";
import { type Crop, cropAt, layOutFields } from "./fields";
import { fordShare, type Ground, MARGIN, terrainId } from "./ground";
import { clamp, fractalNoise, mix, smoothstep } from "./noise";
import { finish, type Steps } from "./steps";

type Color = readonly [number, number, number];

const MEADOW: Color = [0.51, 0.55, 0.325];
const MEADOW_LUSH: Color = [0.4, 0.475, 0.265];
const MEADOW_DRY: Color = [0.66, 0.635, 0.42];
const STRAW: Color = [0.68, 0.63, 0.41];
const SAND: Color = [0.77, 0.7, 0.53];
const WET_SAND: Color = [0.5, 0.45, 0.33];
const BED: Color = [0.3, 0.34, 0.28];
const GRAVEL: Color = [0.68, 0.63, 0.51];
const FOREST_FLOOR: Color = [0.29, 0.32, 0.17];
const STONE: Color = [0.68, 0.65, 0.56];
const ORE: Color = [0.56, 0.41, 0.3];
const CROPS: Record<Crop, Color> = {
	wheat: [0.82, 0.72, 0.43],
	green: [0.44, 0.56, 0.26],
	furrow: [0.48, 0.36, 0.25],
};

/**
 * Noise that repeats after `SPAN` tiles, calculated once: asked for every pixel, the
 * noise itself would take most of the start of a match.
 */
const SAMPLES = 512;
const SPAN = 40;
const TURN = 0.6;

type NoiseAt = (x: number, y: number) => number;

function noiseTable(period: number, octaves: number): NoiseAt {
	const values = new Float32Array(SAMPLES * SAMPLES);
	for (let i = 0; i < values.length; i++) {
		values[i] = fractalNoise(
			((i % SAMPLES) / SAMPLES) * period,
			(Math.floor(i / SAMPLES) / SAMPLES) * period,
			octaves,
			period,
		);
	}
	const mask = SAMPLES - 1;
	// Turned, because lines along the picture would show the lattice of the noise.
	const cos = (Math.cos(TURN) * SAMPLES) / SPAN;
	const sin = (Math.sin(TURN) * SAMPLES) / SPAN;
	return (x, y) =>
		values[
			(Math.floor(y * cos + x * sin) & mask) * SAMPLES +
				(Math.floor(x * cos - y * sin) & mask)
		] as number;
}

/** Pixels that share one value of the slowest noise. */
const BROAD_STEP = 4;

/** The picture is painted in this many steps. */
const STEPS = 32;

/** RGBA, `size` pixels per side, from tile `-MARGIN` on. */
export function paintGround(
	ground: Ground,
	size: number,
	castleSize = 4,
): Uint8Array<ArrayBuffer> {
	return finish(groundSteps(ground, size, castleSize));
}

export function* groundSteps(
	ground: Ground,
	size: number,
	castleSize = 4,
): Steps<Uint8Array<ArrayBuffer>> {
	const { map } = ground;
	const pixels = new Uint8Array(size * size * 4);
	const fields = layOutFields(ground, castleSize);
	const forest = TERRAINS.indexOf("forest");
	const stone = TERRAINS.indexOf("stone");
	const iron = TERRAINS.indexOf("iron");
	const smallAt = noiseTable(32, 3);
	const tuftAt = noiseTable(64, 3);
	yield;
	const fineAt = noiseTable(128, 2);
	yield;
	const broads = new Float32Array(Math.ceil(size / BROAD_STEP));
	let r = 0;
	let g = 0;
	let b = 0;
	const blend = (color: Color, share: number): void => {
		r = mix(r, color[0], share);
		g = mix(g, color[1], share);
		b = mix(b, color[2], share);
	};
	/** How much of each kind lies around a point: borders without steps. */
	const near = { forest: 0, stone: 0, iron: 0 };
	const look = (x: number, y: number): void => {
		const column = Math.floor(x - 0.5);
		const row = Math.floor(y - 0.5);
		const u = x - 0.5 - column;
		const v = y - 0.5 - row;
		near.forest = near.stone = near.iron = 0;
		for (let corner = 0; corner < 4; corner++) {
			const right = corner & 1;
			const below = corner >> 1;
			const kind = terrainId(map, column + right, row + below);
			const weight = (right ? u : 1 - u) * (below ? v : 1 - v);
			if (kind === forest) near.forest += weight;
			else if (kind === stone) near.stone += weight;
			else if (kind === iron) near.iron += weight;
		}
	};
	const stepX = (map.width + 2 * MARGIN) / size;
	const stepY = (map.height + 2 * MARGIN) / size;
	const rowsPerStep = Math.ceil(size / STEPS);
	for (let row = 0; row < size; row++) {
		if (row > 0 && row % rowsPerStep === 0) yield;
		const y = (row + 0.5) * stepY - MARGIN;
		if (row % BROAD_STEP === 0) {
			for (let i = 0; i < broads.length; i++) {
				const x = (i + 0.5) * BROAD_STEP * stepX - MARGIN;
				broads[i] = fractalNoise(x * 0.09 + 40, y * 0.09 + 40, 3);
			}
		}
		const crossed = fields.filter(
			(field) => Math.abs(field.y - y) < field.halfLength + field.halfWidth,
		);
		for (let column = 0; column < size; column++) {
			const x = (column + 0.5) * stepX - MARGIN;
			const broad = broads[Math.floor(column / BROAD_STEP)] as number;
			const small = smallAt(x, y);
			const tuft = tuftAt(x, y);
			const fine = fineAt(x, y);
			r = MEADOW[0];
			g = MEADOW[1];
			b = MEADOW[2];
			blend(MEADOW_LUSH, smoothstep(0.4, 0.7, broad) * 0.8);
			blend(MEADOW_DRY, smoothstep(0.5, 0.8, small) * (1.1 - broad) * 1.1);
			blend(MEADOW_LUSH, smoothstep(0.52, 0.8, tuft) * 0.6);
			blend(MEADOW_DRY, smoothstep(0.42, 0.18, tuft) * 0.45);

			look(x + (small - 0.5) * 1.5, y + (tuft - 0.5) * 1.3);
			if (near.forest > 0) {
				const shade = smoothstep(0.15, 0.85, near.forest);
				blend(FOREST_FLOOR, shade * (0.62 + 0.3 * small));
			}
			if (near.stone > 0) {
				const bare = smoothstep(0.25, 0.75, near.stone + (tuft - 0.5) * 0.5);
				blend(STONE, bare * (0.55 + 0.4 * small));
			}
			if (near.iron > 0) {
				const bare = smoothstep(0.25, 0.75, near.iron + (tuft - 0.5) * 0.5);
				blend(ORE, bare * (0.6 + 0.4 * small));
			}

			for (const field of crossed) {
				const spot = cropAt(field, x, y);
				if (!spot) continue;
				const rows = 0.93 + 0.1 * Math.sin(spot.across * 24);
				const [cr, cg, cb] = CROPS[spot.crop];
				const tone = rows * (0.86 + 0.28 * tuft);
				blend([cr * tone, cg * tone, cb * tone], spot.share * 0.92);
			}

			// Meadow, dry grass, sand, wet sand and bed, in this order down the bank.
			const height = ground.bedAt(x, y) + (small - 0.5) * 0.42;
			blend(STRAW, smoothstep(0.95, 0.5, height) * 0.7);
			blend(SAND, smoothstep(0.55, 0.28, height) * (0.8 + 0.2 * fine));
			blend(WET_SAND, smoothstep(0.16, -0.06, height) * 0.8);
			blend(BED, smoothstep(-0.1, -0.8, height));
			const bank = fordShare(map, x, y);
			if (bank > 0) {
				const gravel = smoothstep(0.25, 1, bank + (tuft - 0.5) * 0.7);
				// On land the gravel ends where the grass begins.
				const low = smoothstep(0.75, 0.2, height);
				blend(GRAVEL, gravel * low * (0.5 + 0.4 * fine));
			}

			const tone = 0.89 + 0.22 * fine;
			const at = (row * size + column) * 4;
			pixels[at] = clamp(r * tone * 255, 0, 255);
			pixels[at + 1] = clamp(g * tone * 255, 0, 255);
			pixels[at + 2] = clamp(b * tone * 255, 0, 255);
			pixels[at + 3] = 255;
		}
	}
	return pixels;
}
