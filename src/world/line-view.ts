/**
 * Lines on the land: the piece that is being planned with its grips, pegs and cord around a
 * piece that is being built, ruts on a finished one. Board: `LineMarks`.
 */

import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";
import {
	type AnyLine,
	METERS_PER_TILE,
	type Stretch,
	type Tile,
	type Ways,
} from "../sim/protocol";
import { Batch, createMesh } from "./batch";
import { type LaidWay, laidTiles } from "./built-ways";
import { type Eye, sphereInView } from "./camera-rig";
import { type Course, coursesOf } from "./course";
import type { Ground } from "./ground";
import type { Land } from "./land";
import { gripPlace } from "./line-ends";
import { smoothstep } from "./noise";
import { createGroundSigns, pixelAt, plate, type Tone } from "./sign-tools";
import { cordModel, pegModel } from "./site-models";
import type { SpriteName } from "./sprite-atlas";
import type { SpriteLayer, SpriteLayers } from "./sprites";
import type { LineEnd, LinePreview } from "./view";
import type { WayPoint } from "./ways";

/** Edge lengths on the screen in CSS pixels, with the empty border of the pictures. */
const GRIP = 64;
const SIGN = 54;
/** From the ground to the middle of the sign. */
const SIGN_UP = 39;
/** What is planned stands so high, in metres: the sign floats above it. */
const HEIGHTS: Record<AnyLine, number> = {
	way: 0,
	palisade: 3,
	wall: 6.4,
	moat: 0,
	outwall: 2.7,
};
const WHITE: Tone = [1, 1, 1];
const WOAD: Tone = [0.153, 0.286, 0.427];
const MADDER: Tone = [0.557, 0.165, 0.137];
const EARTH: Tone = [0.93, 0.87, 0.79];
/** From here on nobody sees the ruts, in metres. */
const RUTS_TO = 260;

interface Shown extends LaidWay {
	courses: Course[];
}

export interface LineInput {
	eye: Eye;
	/** CSS pixels. */
	viewHeight: number;
	sprites: SpriteLayers;
}

export interface LineView {
	preview: LinePreview | null;
	/** Ids of stretches. */
	selected: number | null;
	hovered: number | null;
	setWays(ways: Ways): void;
	/** Moats and tick of the last snapshot: lays the earth and shows what is finished. */
	watch(tick: number, moats?: readonly Stretch[]): void;
	update(input: LineInput): void;
}

export function createLineView(
	scene: Scene,
	ground: Ground,
	material: StandardMaterial,
	shadows: ShadowGenerator,
	land: Pick<Land, "layWays">,
): LineView {
	const { stroke } = createGroundSigns(ground);
	const make = (name: string, model: Parameters<typeof createMesh>[1]) => {
		const mesh = createMesh(name, model, material, scene);
		mesh.receiveShadows = true;
		return new Batch(mesh, { tint: 4 }, 32).castShadows(shadows);
	};
	const pegs = make("peg", pegModel());
	const cords = make("cord", cordModel());
	let ways: Ways["stretches"] = [];
	let moats: readonly Stretch[] = [];
	let shown: Shown[] = [];
	let tick = 0;

	const settle = (): void => {
		const before = new Map(shown.map((way) => [way.id, way]));
		const changed: Tile[] = [];
		shown = [...ways, ...moats].map((stretch) => {
			const old = before.get(stretch.id);
			before.delete(stretch.id);
			const laid = laidTiles(stretch, tick);
			const isReady = tick >= stretch.begunTick + stretch.buildTicks;
			if (old?.laid !== laid || old.isReady !== isReady) {
				changed.push(...stretch.tiles);
			}
			const courses = old?.courses ?? coursesOf(stretch.tiles);
			return { ...stretch, laid, isReady, courses };
		});
		for (const { tiles } of before.values()) changed.push(...tiles);
		if (changed.length > 0) land.layWays(shown, changed);
	};

	const isInView = (eye: Eye, { points }: Course): boolean => {
		const first = points[0] as WayPoint;
		const last = points.at(-1) as WayPoint;
		const x = ((first.x + last.x) / 2) * METERS_PER_TILE;
		const y = ((first.y + last.y) / 2) * METERS_PER_TILE;
		const reach = Math.hypot(last.x - first.x, last.y - first.y) / 2 + 2;
		const height = ground.heightAt(x / METERS_PER_TILE, y / METERS_PER_TILE);
		return sphereInView(eye, x, height, y, reach * METERS_PER_TILE);
	};

	/** Closed line around a course. */
	const outline = (
		layer: SpriteLayer,
		sprite: SpriteName,
		{ left, right }: Course,
		width: number,
		tone: Tone,
	): void => {
		const around = [...left, ...right.toReversed()];
		for (const [i, from] of around.entries()) {
			const to = around[(i + 1) % around.length] as WayPoint;
			stroke(layer, sprite, from, to, width, tone, 1);
		}
	};

	/** The field of one tile between both sides of its course. */
	const field = (
		layer: SpriteLayer,
		sprite: SpriteName,
		{ left, right }: Course,
		i: number,
		tone: Tone,
		alpha: number,
	): void => {
		const [a, b] = [left[i], left[i + 1]] as [WayPoint, WayPoint];
		const [c, d] = [right[i], right[i + 1]] as [WayPoint, WayPoint];
		const from = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 };
		const to = { x: (b.x + d.x) / 2, y: (b.y + d.y) / 2 };
		stroke(layer, sprite, from, to, 1, tone, alpha);
	};

	const peg = ({ x, y }: WayPoint, thick: number): void => {
		const { list } = pegs;
		const slot = list.add();
		const { matrix, tint } = list.data;
		matrix.fill(0, slot * 16, slot * 16 + 16);
		matrix[slot * 16] = matrix[slot * 16 + 10] = thick;
		matrix[slot * 16 + 5] = matrix[slot * 16 + 15] = 1;
		matrix[slot * 16 + 12] = x * METERS_PER_TILE;
		matrix[slot * 16 + 13] = ground.heightAt(x, y);
		matrix[slot * 16 + 14] = y * METERS_PER_TILE;
		tint.fill(1, slot * 4, slot * 4 + 4);
	};

	const cord = (from: WayPoint, to: WayPoint, thick: number): void => {
		const { list } = cords;
		const slot = list.add();
		const { matrix, tint } = list.data;
		const [dx, dz] = [to.x - from.x, to.y - from.y];
		const length = Math.hypot(dx, dz) || 1;
		const low = ground.heightAt(from.x, from.y);
		const high = ground.heightAt(to.x, to.y);
		matrix.set(
			[
				...[(dz / length) * thick, 0, (-dx / length) * thick, 0],
				...[0, 1, 0, 0],
				...[dx * METERS_PER_TILE, high - low, dz * METERS_PER_TILE, 0],
				...[from.x * METERS_PER_TILE, low, from.y * METERS_PER_TILE, 1],
			],
			slot * 16,
		);
		tint.fill(1, slot * 4, slot * 4 + 4);
	};

	const grip = (input: LineInput, end: LineEnd, at: WayPoint): void => {
		const sprite: SpriteName = end.isActive
			? end.look === "hover"
				? "gripActiveHover"
				: end.look === "held"
					? "gripHeld"
					: end.look === "focus"
						? "gripFocus"
						: "gripActive"
			: end.look === "hover"
				? "gripRestHover"
				: "gripRest";
		const x = at.x * METERS_PER_TILE;
		const y = ground.heightAt(at.x, at.y);
		const z = at.y * METERS_PER_TILE;
		const pixel = pixelAt(input, x, y, z);
		plate(input, sprite, x, y, z, pixel, 0, 0, GRIP, GRIP, WHITE);
	};

	const drawPreview = (input: LineInput, line: LinePreview): void => {
		const { ground: layer, overlay } = input.sprites;
		const width = Math.max(0.1, input.eye.distance * 0.0013);
		let at = 0;
		const blocked: WayPoint[] = [];
		const middles: WayPoint[] = [];
		for (const course of coursesOf(line.tiles)) {
			const { points, left, right } = course;
			const tiles = line.tiles.slice(at, at + points.length);
			at += points.length;
			middles.push(...points);
			for (const [i, { spot }] of tiles.entries()) {
				if (spot === "blocked") continue;
				field(layer, "plate", course, i, EARTH, spot === "new" ? 0.42 : 0.16);
			}
			for (let i = 1; i < points.length; i++) {
				const [a, b] = [left[i], right[i]] as [WayPoint, WayPoint];
				stroke(layer, "stroke", a, b, width * 0.6, WOAD, 0.85);
			}
			outline(layer, "stroke", course, width, WOAD);
			for (const [i, { spot }] of tiles.entries()) {
				if (spot !== "blocked") continue;
				blocked.push(points[i] as WayPoint);
				// Seen through houses, or nobody would know what is in the way.
				field(overlay, "hatched", course, i, WHITE, 0.9);
				const sides = [left, right].map((side) => side.slice(i, i + 2));
				const [[a, b], [c, d]] = sides as [WayPoint[], WayPoint[]];
				for (const [from, to] of [
					[a, b],
					[c, d],
					...(tiles[i - 1]?.spot === "blocked" ? [] : [[a, c]]),
					...(tiles[i + 1]?.spot === "blocked" ? [] : [[b, d]]),
				] as [WayPoint, WayPoint][]) {
					stroke(overlay, "stroke", from, to, width * 1.3, MADDER, 1);
				}
			}
		}
		const signed = blocked.length > 0 ? blocked : middles;
		const first = signed[Math.floor((signed.length - 1) / 2)];
		const second = signed[Math.ceil((signed.length - 1) / 2)];
		if (first && second) {
			const [tx, ty] = [(first.x + second.x) / 2, (first.y + second.y) / 2];
			const x = tx * METERS_PER_TILE;
			const y = ground.heightAt(tx, ty);
			const z = ty * METERS_PER_TILE;
			const pixel = pixelAt(input, x, y, z);
			const sprite: SpriteName = !line.isAllowed
				? "signBlocked"
				: line.isWarned
					? "signWarning"
					: "signFree";
			const top = y + (blocked.length > 0 ? 0 : HEIGHTS[line.kind ?? "way"]);
			plate(input, sprite, x, top, z, pixel, 0, SIGN_UP, SIGN, SIGN, WHITE);
		}
		const [from, to] = line.ends;
		const ends = [from, to] as const;
		// The one that is steered lies on top.
		for (const isActive of [false, true]) {
			for (const [i, end] of ends.entries()) {
				if (end.isActive === isActive) {
					grip(input, end, gripPlace(ends, i as 0 | 1));
				}
			}
		}
	};

	const view: LineView = {
		preview: null,
		selected: null,
		hovered: null,
		setWays({ stretches }) {
			ways = stretches;
			settle();
		},
		watch(next, dug = []) {
			tick = next;
			moats = dug;
			settle();
		},
		update(input) {
			const { eye, sprites } = input;
			pegs.list.begin();
			cords.list.begin();
			const ruts = 0.9 * smoothstep(RUTS_TO, RUTS_TO * 0.45, eye.distance);
			// Too thin to be seen from far away.
			const thick = 1 + 1.2 * smoothstep(40, 170, eye.distance);
			for (const { id, line, courses, isReady } of shown) {
				for (const course of courses) {
					if (!isInView(eye, course)) continue;
					if (!isReady) {
						for (const side of [course.left, course.right]) {
							for (const [i, point] of side.entries()) {
								peg(point, thick);
								const next = side[i + 1];
								if (next) cord(point, next, thick);
							}
						}
					} else if (ruts > 0 && line === "way") {
						for (let i = 0; i < course.points.length; i++) {
							field(sprites.ground, "ruts", course, i, WHITE, ruts);
						}
					}
					const width = Math.max(0.2, eye.distance * 0.0026);
					if (id === view.selected) {
						outline(sprites.ground, "line", course, width, WHITE);
					} else if (id === view.hovered) {
						outline(sprites.ground, "dash", course, width, WHITE);
					}
				}
			}
			if (view.preview) drawPreview(input, view.preview);
			pegs.upload();
			cords.upload();
		},
	};
	return view;
}
