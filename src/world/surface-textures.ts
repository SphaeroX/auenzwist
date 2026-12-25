/**
 * Pictures of the building materials, calculated at the start. Base colors follow
 * WorldStyle. Relief is painted in, lit from above.
 */

import {
	clamp,
	fractalNoise,
	lattice,
	mix,
	smoothstep,
	valueNoise,
} from "./noise";
import { finish, type Steps } from "./steps";
import { LAYERS, type Layer } from "./surface-layers";

type Color = readonly [r: number, g: number, b: number, ...rest: number[]];
/** Red, green, blue and height of one point. Reused between points. */
type Sample = [r: number, g: number, b: number, height: number];
type Painter = (u: number, v: number, out: Sample) => void;

const known = new Map<string, Color>();

/** Asked for every pixel, therefore remembered. */
function hex(value: string): Color {
	let color = known.get(value);
	if (!color) {
		const n = Number.parseInt(value.slice(1), 16);
		color = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
		known.set(value, color);
	}
	return color;
}

function put(
	out: Sample,
	a: Color,
	b: Color,
	share: number,
	tone: number,
	height: number,
): void {
	out[0] = mix(a[0], b[0], share) * tone;
	out[1] = mix(a[1], b[1], share) * tone;
	out[2] = mix(a[2], b[2], share) * tone;
	out[3] = height;
}

const modulo = (value: number, by: number): number => ((value % by) + by) % by;

/** Rows of stones with uneven widths. */
function masonry(rows: number, stones: number): Painter {
	const light = hex("#e4d9c0");
	const dark = hex("#b5a78c");
	const joint = hex("#b0a386");
	const warm = hex("#b8986c");
	return (u, v, out) => {
		const wobble = (fractalNoise(u * 8, v * 8, 2, 8) - 0.5) * 0.03;
		const y = modulo(v + wobble, 1) * rows;
		const row = Math.floor(y);
		const offset = lattice(row, 91);
		const x = modulo(u + offset + wobble, 1) * stones;
		const column = Math.floor(x);
		// Neighbours share a joint that is moved to and fro.
		const left = (lattice(column, row + 7) - 0.5) * 0.5;
		const right = (lattice((column + 1) % stones, row + 7) - 0.5) * 0.5;
		const fx = x - column;
		const stone = fx < left ? column - 1 : fx > 1 + right ? column + 1 : column;
		const edgeX =
			Math.min(Math.abs(fx - left), Math.abs(fx - 1 - right)) / stones;
		const fy = y - row;
		const edgeY = Math.min(fy, 1 - fy) / rows;
		const grain = fractalNoise(u * 32, v * 32, 3, 32);
		const face = smoothstep(
			0.003,
			0.016,
			Math.min(edgeX, edgeY) + (grain - 0.5) * 0.008,
		);
		const id = lattice(modulo(stone, stones) + row * 17, 3);
		const tone = lattice(modulo(stone, stones) + row * 17, 5);
		put(out, light, dark, id, (0.82 + 0.3 * tone) * (0.82 + 0.36 * grain), 0);
		if (tone < 0.13) put(out, out, warm, 0.4, 1, 0);
		put(
			out,
			joint,
			[out[0], out[1], out[2]],
			face,
			mix(0.85, 1, face),
			face * (0.7 + 0.3 * id) + grain * 0.25,
		);
	};
}

/** Overlapping rows of shingles or tiles, lower edge towards v = 0. */
function shingles(
	rows: number,
	columns: number,
	light: Color,
	dark: Color,
	rounded: number,
): Painter {
	const moss = hex("#6a6b4c");
	return (u, v, out) => {
		const y = v * rows;
		const row = Math.floor(y);
		const x = u * columns + (row % 2) * 0.5;
		const column = Math.floor(x);
		const fx = x - column;
		const id = lattice(modulo(column, columns) + row * 23, 11);
		const curve = rounded * (Math.abs(fx - 0.5) * 2) ** 2.5;
		const own = y - row - (id - 0.5) * 0.12 - curve;
		const covered = own < 0;
		const gap = smoothstep(0, 0.08, Math.min(fx, 1 - fx));
		const grain = fractalNoise(u * 64, v * 16, 2, 16);
		const tone =
			(0.8 + 0.4 * grain) *
			(covered ? 0.55 : mix(1.08, 0.8, own)) *
			(0.55 + 0.45 * gap);
		put(out, light, dark, id, tone, covered ? 0 : (1 - own) * 0.7 + gap * 0.3);
		const old = smoothstep(0.58, 0.82, fractalNoise(u * 4, v * 4, 3, 4));
		put(out, out, moss, old * 0.3, 1, out[3]);
	};
}

const PAINTERS: Record<Layer, Painter> = {
	plain(u, v, out) {
		const n = fractalNoise(u * 16, v * 16, 3, 16);
		put(out, [1, 1, 1], [1, 1, 1], 0, 0.88 + 0.22 * n, n * 0.1);
	},
	rubble: masonry(12, 8),
	plaster(u, v, out) {
		const n = fractalNoise(u * 4, v * 4, 4, 4);
		const fine = valueNoise(u * 64, v * 64, 64);
		put(
			out,
			hex("#f6eedb"),
			hex("#dccfb2"),
			smoothstep(0.4, 0.85, n),
			0.95 + 0.1 * fine,
			n * 0.3,
		);
	},
	oak(u, v, out) {
		const warp = valueNoise(u * 4, v * 2, 2) * 3;
		const grain = fractalNoise(u * 32 + warp, v * 2, 3, 2);
		put(
			out,
			hex("#5a4029"),
			hex("#8b6845"),
			smoothstep(0.3, 0.7, grain),
			0.95,
			grain,
		);
	},
	planks(u, v, out) {
		const x = u * 8;
		const board = Math.floor(x);
		const fx = x - board;
		const grain = fractalNoise(u * 64, v * 4 + board * 3, 3, 4);
		const gap = smoothstep(0, 0.07, Math.min(fx, 1 - fx));
		const tone = (0.8 + 0.35 * lattice(board, 21)) * (0.35 + 0.65 * gap);
		put(out, hex("#6b5137"), hex("#9c7b55"), grain, tone, gap);
	},
	shingle: shingles(14, 18, hex("#6a5c4e"), hex("#978978"), 0),
	tile: shingles(12, 14, hex("#7a3a2a"), hex("#a4573c"), 0.3),
	thatch(u, v, out) {
		// Reed stalks run down the slope; old and new bundles differ, no rows show.
		const bend = (fractalNoise(u * 4, v * 4, 2, 4) - 0.5) * 0.035;
		const straw = fractalNoise((u + bend) * 128, v * 8, 2, 8);
		const bundle = fractalNoise((u + bend) * 32, v * 4, 3, 4);
		const patch = fractalNoise(u * 4, v * 4, 3, 4);
		const tips = valueNoise(u * 64, v * 32, 32);
		put(
			out,
			hex("#8d7a55"),
			hex("#d9c08c"),
			clamp(straw * 0.6 + bundle * 0.5 + (patch - 0.5) * 0.5, 0, 1),
			0.62 + 0.42 * straw + 0.2 * bundle + 0.1 * tips,
			straw * 0.7 + bundle * 0.4 + tips * 0.35,
		);
	},
	cloth(u, v, out) {
		const weave = Math.sin(u * Math.PI * 64) * Math.sin(v * Math.PI * 64);
		const fold = fractalNoise(u * 4, v * 4, 3, 4);
		put(
			out,
			[1, 1, 1],
			[1, 1, 1],
			0,
			0.82 + 0.05 * weave + 0.25 * fold,
			fold * 0.2,
		);
	},
	mail(u, v, out) {
		let ring = 0;
		for (const shift of [0, 0.5]) {
			const x = modulo(u * 8 + shift, 1) - 0.5;
			const y = modulo(v * 8 + shift, 1) - 0.5;
			const distance = Math.abs(Math.hypot(x, y * 1.15) - 0.34) / 0.15;
			ring = Math.max(ring, 1 - distance * distance);
		}
		put(out, hex("#34373a"), hex("#a7abae"), clamp(ring, 0, 1), 1, ring * 0.2);
	},
	earth(u, v, out) {
		const n = fractalNoise(u * 32, v * 32, 4, 32);
		const m = fractalNoise(u * 8, v * 8, 3, 8);
		put(
			out,
			[1, 1, 1],
			[1, 1, 1],
			0,
			0.62 + 0.42 * n + 0.16 * m,
			n * 0.5 + m * 0.5,
		);
	},
	cobble(u, v, out) {
		const x = u * 12;
		const y = v * 12;
		let first = 9;
		let second = 9;
		let id = 0;
		for (let dx = -1; dx <= 1; dx++) {
			for (let dy = -1; dy <= 1; dy++) {
				const cx = Math.floor(x) + dx;
				const cy = Math.floor(y) + dy;
				const kx = modulo(cx, 12);
				const ky = modulo(cy, 12);
				const distance = Math.hypot(
					cx + 0.15 + 0.7 * lattice(kx, ky + 40) - x,
					cy + 0.15 + 0.7 * lattice(kx, ky + 60) - y,
				);
				if (distance < first) {
					second = first;
					first = distance;
					id = lattice(kx, ky + 80);
				} else if (distance < second) second = distance;
			}
		}
		const face = smoothstep(0.03, 0.26, second - first);
		const grain = fractalNoise(u * 32, v * 32, 2, 32);
		put(
			out,
			hex("#a59b86"),
			hex("#827a6d"),
			id,
			(0.45 + 0.55 * face) * (0.8 + 0.4 * grain),
			face,
		);
	},
	leaves(u, v, out) {
		// Overlapping round leaves. Blue tells the holes, red and green go on beneath them.
		let best = 0;
		let tone = 0.5;
		const cells = 16;
		const x = u * cells;
		const y = v * cells;
		for (let dx = -1; dx <= 1; dx++) {
			for (let dy = -1; dy <= 1; dy++) {
				const cx = Math.floor(x) + dx;
				const cy = Math.floor(y) + dy;
				const kx = modulo(cx, cells);
				const ky = modulo(cy, cells);
				const px = x - cx - lattice(kx, ky + 100);
				const py = y - cy - lattice(kx, ky + 120);
				const turn = lattice(kx, ky + 140) * Math.PI;
				const along = px * Math.cos(turn) + py * Math.sin(turn);
				const across = py * Math.cos(turn) - px * Math.sin(turn);
				const inside = 1 - Math.hypot(along / 0.72, across / 0.44);
				const rank = inside > 0 ? 0.3 + lattice(kx, ky + 160) : 0;
				if (rank > best) {
					best = rank;
					tone =
						0.55 + 0.45 * lattice(kx, ky + 180) + 0.25 * Math.min(0.6, inside);
				}
			}
		}
		const light = clamp(tone * 1.02, 0.3, 1);
		out[0] = out[1] = light;
		out[2] = best > 0 ? light : 0;
		out[3] = 0;
	},
	needles(u, v, out) {
		// Twigs hang in rows. Blue tells the gaps between them, as with the leaves.
		const twig = u * 9 + Math.sin(v * Math.PI * 4) * 0.25;
		const across = Math.abs(twig - Math.floor(twig) - 0.5) * 2;
		const comb = Math.abs(((v * 26 + across * 1.6) % 1) - 0.5) * 2;
		const noise = fractalNoise(u * 16, v * 16, 3, 16);
		const tone =
			(1.12 - 0.62 * across) * (0.72 + 0.4 * comb) * (0.6 + 0.8 * noise);
		const light = clamp(tone, 0.24, 1);
		out[0] = out[1] = light;
		out[2] = across + (noise - 0.5) * 0.9 > 0.86 ? 0 : light;
		out[3] = 0;
	},
	water(u, v, out) {
		const long = fractalNoise(u * 4, v * 16, 3, 4);
		const fine = fractalNoise(u * 8, v * 64, 2, 8);
		const spots = fractalNoise(u * 16, v * 16, 3, 16);
		out[0] = long;
		out[1] = fine;
		out[2] = spots;
		out[3] = 0;
	},
};

/** Strength of the painted relief. */
const RELIEF: Partial<Record<Layer, number>> = {
	rubble: 0.55,
	shingle: 0.35,
	tile: 0.4,
	thatch: 0.35,
	cobble: 0.6,
	oak: 0.25,
	earth: 0.7,
};

/** RGBA pictures of all layers behind each other, row 0 at v = 0. */
export function paintLayers(size: number): Uint8Array<ArrayBuffer> {
	return finish(layerSteps(size));
}

/** One layer per step. */
export function* layerSteps(size: number): Steps<Uint8Array<ArrayBuffer>> {
	const layerBytes = size * size * 4;
	const pixels = new Uint8Array(layerBytes * LAYERS.length);
	const colors = new Float32Array(size * size * 3);
	const heights = new Float32Array(size * size);
	const sample: Sample = [0, 0, 0, 0];
	for (const [index, layer] of LAYERS.entries()) {
		if (index > 0) yield;
		const paint = PAINTERS[layer];
		for (let y = 0; y < size; y++) {
			for (let x = 0; x < size; x++) {
				paint((x + 0.5) / size, (y + 0.5) / size, sample);
				const i = y * size + x;
				colors[i * 3] = sample[0];
				colors[i * 3 + 1] = sample[1];
				colors[i * 3 + 2] = sample[2];
				heights[i] = sample[3];
			}
		}
		const relief = ((RELIEF[layer] ?? 0) * size) / 512;
		for (let y = 0; y < size; y++) {
			for (let x = 0; x < size; x++) {
				const i = y * size + x;
				const above = heights[((y + 1) % size) * size + x] as number;
				const beside = heights[y * size + ((x + 1) % size)] as number;
				const own = heights[i] as number;
				const light = 1 + relief * clamp(2 * own - above - beside, -0.7, 0.7);
				const at = index * layerBytes + i * 4;
				for (let c = 0; c < 3; c++) {
					pixels[at + c] = clamp(
						(colors[i * 3 + c] as number) * light * 255,
						0,
						255,
					);
				}
				pixels[at + 3] = 255;
			}
		}
	}
	return pixels;
}
