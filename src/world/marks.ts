/** Signs of the game on top of the land: selection, orders, health, squads, arrows. */

import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";
import {
	HUMAN,
	METERS_PER_TILE,
	PROJECTILE,
	type Snapshot,
	type SquadState,
	type StandingBuilding,
	type StandingKind,
	UNITS_PER_TILE,
	type WarSquadState,
} from "../sim/protocol";
import { type ArrowHeights, arrowHeights } from "./arrow-path";
import { Batch, createMesh } from "./batch";
import type { Eye } from "./camera-rig";
import type { Crown } from "./crown";
import type { FigureTracker } from "./figure-tracker";
import type { Ground } from "./ground";
import { barHeight, placeSigns, SIGN, SIGN_GAP, SIGN_LIFT } from "./labels";
import { clamp, smoothstep } from "./noise";
import { raftCourse } from "./raft-course";
import { createGroundSigns, pixelAt, plate } from "./sign-tools";
import { arrowModel } from "./site-models";
import { type SpriteName, signOf } from "./sprite-atlas";
import type { SpriteLayers } from "./sprites";
import type { Preview, Selection } from "./view";
import { housesToServe, reachRing } from "./water-reach";

type Tail<Parts extends unknown[]> = Parts extends [unknown, ...infer Rest]
	? Rest
	: never;

const ORDER_MS = 1100;
/** Sizes on the screen in CSS pixels. */
const BAR = { width: 46, height: 6 };
/** Upper edge of the picture that the bar of the page covers, with room for a health bar. */
const COVERED = 74;

/** What the player should see on the squad itself: flight goes before the height. */
export function stateSigns(
	{ owner }: SquadState,
	state: WarSquadState | undefined,
): SpriteName[] {
	if (state?.flees) return ["signFlee"];
	return owner === HUMAN && state?.isHigher ? ["signHigher"] : [];
}

interface OrderMark {
	x: number;
	y: number;
	kind: "move" | "attack";
	since: number;
}

export interface MarkInput {
	eye: Eye;
	now: number;
	/** CSS pixels. */
	viewHeight: number;
	/** Progress from the last snapshot to the next, 0 to 1. */
	share: number;
	snapshot: Snapshot | null;
	previous: Snapshot | null;
	figures: FigureTracker;
	sprites: SpriteLayers;
}

export interface Marks {
	selection: Selection;
	/** Building under the pointer. */
	hovered: number | null;
	preview: Preview | null;
	crosshair: { x: number; y: number } | null;
	showOrder(x: number, y: number, kind: "move" | "attack", now: number): void;
	update(input: MarkInput): void;
}

export interface Shape {
	size: number;
	height: number;
}

export function createMarks(
	scene: Scene,
	ground: Ground,
	material: StandardMaterial,
	shapeOf: (kind: StandingKind) => Shape,
	baseOf: (x: number, y: number, size: number) => number,
	/** How far a well reaches, in tiles from middle to middle. */
	wellReach: number,
	crown: Crown,
): Marks {
	const arrows = new Batch(
		createMesh("arrow", arrowModel(), material, scene),
		{ tint: 4 },
		32,
	);
	let orders: OrderMark[] = [];
	const { lay: layOn, stroke } = createGroundSigns(ground);
	const lay = (
		{ ground: layer }: SpriteLayers,
		...sign: Tail<Parameters<typeof layOn>>
	): void => layOn(layer, ...sign);
	const WHITE = [1, 1, 1] as const;
	const STEEP = [0.56, 0.17, 0.14] as const;

	/** Ring around a man on a wall: level, on the walk. */
	const ringOnTop = (
		sprites: SpriteLayers,
		slot: number,
		x: number,
		y: number,
		lift: number,
		width: number,
	): void => {
		const across = Math.min(width, 0.3) * METERS_PER_TILE;
		sprites.ground.add(
			"ring",
			(x + (crown.shiftX[slot] as number)) * METERS_PER_TILE,
			ground.heightAt(x, y) + lift + 0.12,
			(y + (crown.shiftY[slot] as number)) * METERS_PER_TILE,
			[1, 0, 0],
			across,
			[0, 0, -1],
			across,
			...WHITE,
			1,
		);
	};

	const outline = (
		sprites: SpriteLayers,
		x: number,
		y: number,
		size: number,
		distance: number,
		sprite: SpriteName = "line",
	): void => {
		const gap = 0.12;
		// About four CSS pixels at any distance.
		const width = Math.max(0.2, distance * 0.0026);
		for (let i = 0; i < size; i++) {
			const along = -gap + ((i + 0.5) * (size + 2 * gap)) / size;
			const step = (size + 2 * gap) / size;
			lay(sprites, sprite, x + along, y - gap, step, width, 0, WHITE, 1);
			lay(sprites, sprite, x + along, y + size + gap, step, width, 0, WHITE, 1);
			const turn = Math.PI / 2;
			lay(sprites, sprite, x - gap, y + along, step, width, turn, WHITE, 1);
			lay(
				sprites,
				sprite,
				x + size + gap,
				y + along,
				step,
				width,
				turn,
				WHITE,
				1,
			);
		}
	};

	const INK = [0.16, 0.13, 0.1] as const;
	const GOOD = [0.42, 0.55, 0.24] as const;
	const HURT = [0.82, 0.61, 0.22] as const;
	const WORSE = [0.68, 0.2, 0.15] as const;

	const healthBar = (
		input: MarkInput,
		x: number,
		y: number,
		z: number,
		shiftY: number,
		share: number,
		scale = 1,
	): void => {
		const pixel = pixelAt(input, x, y, z);
		const width = BAR.width * scale;
		const tone = share > 0.66 ? GOOD : share > 0.33 ? HURT : WORSE;
		plate(
			input,
			"plate",
			x,
			y,
			z,
			pixel,
			0,
			shiftY,
			width + 3,
			BAR.height + 3,
			INK,
		);
		const filled = width * clamp(share, 0.03, 1);
		plate(
			input,
			"plate",
			x,
			y,
			z,
			pixel,
			(filled - width) / 2,
			shiftY,
			filled,
			BAR.height,
			tone,
		);
	};

	/** Place of a point on the screen in CSS pixels from its middle, along `axis`. */
	const onScreen = (
		{ eye }: MarkInput,
		at: readonly [number, number, number],
		pixel: number,
		axis: ArrayLike<number>,
	): number =>
		at.reduce(
			(sum, value, i) =>
				sum + (value - (eye.position[i] as number)) * (axis[i] as number),
			0,
		) / pixel;

	const buildingBar = (
		input: MarkInput,
		{ x, y, kind, hp, maxHp }: StandingBuilding,
	): void => {
		const { size, height } = shapeOf(kind);
		const base = baseOf(x, y, size);
		const px = (x + size / 2) * METERS_PER_TILE;
		const pz = (y + size / 2) * METERS_PER_TILE;
		const screenHeight = (py: number): number =>
			onScreen(input, [px, py, pz], pixelAt(input, px, py, pz), input.eye.up);
		// Clear of the flag on the keep.
		const top = base + height + 1 + 0.8 * Math.max(0, size - 3);
		const roof = screenHeight(top) + 8;
		const limit = input.viewHeight / 2 - COVERED;
		const shown = barHeight(roof, screenHeight(base), limit);
		// The castle decides the match; its bar is the longest.
		const scale = 0.9 + 0.2 * size;
		healthBar(input, px, top, pz, 8 + shown - roof, hp / maxHp, scale);
	};

	/**
	 * How far the water of a well comes, and a bucket over each house that gets it. A planned
	 * well shows only those that it would help, the same that the build bar counts.
	 */
	const waterReach = (
		input: MarkInput,
		{ x, y, owner }: Pick<StandingBuilding, "x" | "y" | "owner">,
		isPlanned = false,
	): void => {
		const half = shapeOf("well").size / 2;
		const middle = { x: x + half, y: y + half };
		const width = Math.max(0.2, input.eye.distance * 0.0026);
		const ring = reachRing(middle, wellReach);
		for (const [i, to] of ring.entries()) {
			const from = ring[i - 1];
			if (!from) continue;
			stroke(input.sprites.ground, "line", from, to, width, WHITE, 1);
		}
		const { near, dry } = housesToServe(
			input.snapshot ?? { buildings: [] },
			owner,
			(kind) => shapeOf(kind).size,
			middle,
			wellReach,
		);
		const houses = isPlanned ? dry : near;
		const { size, height } = shapeOf("house");
		for (const house of houses) {
			const at = [
				(house.x + size / 2) * METERS_PER_TILE,
				baseOf(house.x, house.y, size) + height,
				(house.y + size / 2) * METERS_PER_TILE,
			] as const;
			const pixel = pixelAt(input, ...at);
			plate(input, "signWater", ...at, pixel, 0, 32, 54, 54, WHITE);
		}
	};

	/** Arrowheads on the water: this way the rafts of a planned landing will go. */
	const raftWay = (
		sprites: SpriteLayers,
		{ x, y }: { x: number; y: number },
		distance: number,
	): void => {
		const { size } = shapeOf("landing");
		const course = raftCourse(ground.map, { x, y }, size) ?? [];
		const width = Math.max(0.16, distance * 0.0024);
		for (let i = 1; i < course.length; i += 2) {
			const [from, to] = [course[i - 1], course[i]];
			if (!from || !to) continue;
			const [dx, dy] = [to.x - from.x, to.y - from.y];
			const far = Math.hypot(dx, dy) || 1;
			const [fx, fy] = [dx / far, dy / far];
			const tip = { x: to.x + 0.5 + fx * 0.3, y: to.y + 0.5 + fy * 0.3 };
			for (const side of [-0.5, 0.5]) {
				const end = {
					x: tip.x - fx * 0.55 - fy * side,
					y: tip.y - fy * 0.55 + fx * side,
				};
				stroke(sprites.ground, "line", end, tip, width, WHITE, 0.95);
			}
		}
	};

	const marks: Marks = {
		selection: { buildings: [], squads: [] },
		hovered: null,
		preview: null,
		crosshair: null,
		showOrder(x, y, kind, now) {
			orders.push({ x, y, kind, since: now });
		},
		update(input) {
			const { eye, now, snapshot, previous, share, figures, sprites } = input;
			const { selection, preview, crosshair } = marks;
			arrows.list.begin();

			for (const building of snapshot?.buildings ?? []) {
				const { id, kind, x, y, hp, maxHp, progress } = building;
				const selected = selection.buildings.includes(id);
				if (selected || id === marks.hovered) {
					const { size } = shapeOf(kind);
					const sprite = selected ? "line" : "dash";
					outline(sprites, x, y, size, eye.distance, sprite);
				}
				if (kind === "well" && selected && progress >= 1) {
					waterReach(input, building);
				}
				if (progress < 1 || (!selected && hp >= maxHp)) continue;
				buildingBar(input, building);
			}

			if (selection.squads.length > 0) {
				for (let slot = 0; slot < figures.slots; slot++) {
					if (!figures.alive[slot]) continue;
					if (!selection.squads.includes(figures.squad[slot] as number))
						continue;
					const x = figures.x[slot] as number;
					const y = figures.y[slot] as number;
					// Never thinner than about two pixels.
					const width = Math.max(0.42, eye.distance * 0.0042);
					const lift = crown.lift[slot] as number;
					if (lift > 0) {
						ringOnTop(sprites, slot, x, y, lift, width);
						continue;
					}
					const shownX = x + (crown.shiftX[slot] as number);
					const shownY = y + (crown.shiftY[slot] as number);
					lay(sprites, "ring", shownX, shownY, width, width, 0, WHITE, 1);
				}
			}
			const signs = (snapshot?.squads ?? []).map((squad) => {
				const before = previous?.squads.find(({ id }) => id === squad.id);
				const x = before ? before.x + (squad.x - before.x) * share : squad.x;
				const y = before ? before.y + (squad.y - before.y) * share : squad.y;
				const at = [
					x * METERS_PER_TILE,
					ground.heightAt(x, y) + crown.ofSquad(squad.id) + SIGN_LIFT,
					y * METERS_PER_TILE,
				] as const;
				const pixel = pixelAt(input, ...at);
				return {
					squad,
					at,
					pixel,
					label: {
						x: onScreen(input, at, pixel, eye.right),
						y: onScreen(input, at, pixel, eye.up),
					},
				};
			});
			const places = placeSigns(signs.map(({ label }) => label));
			for (const [i, { squad, at, pixel, label }] of signs.entries()) {
				const place = places[i] ?? label;
				const aside = (place.x - label.x) * pixel;
				const above = (place.y - label.y) * pixel;
				const shift = (axis: 0 | 1 | 2): number =>
					at[axis] +
					(eye.right[axis] as number) * aside +
					(eye.up[axis] as number) * above;
				const [wx, wy, wz] = [shift(0), shift(1), shift(2)];
				const selected = selection.squads.includes(squad.id);
				const middle = SIGN_GAP + SIGN.height / 2;
				if (selected) {
					plate(
						input,
						"halo",
						wx,
						wy,
						wz,
						pixel,
						0,
						middle,
						SIGN.width + 9,
						SIGN.height + 9,
						WHITE,
					);
				}
				const sign = signOf(squad.kind, squad.owner);
				plate(
					input,
					sign,
					wx,
					wy,
					wz,
					pixel,
					0,
					middle,
					SIGN.width,
					SIGN.height,
					WHITE,
				);
				const states = stateSigns(squad, snapshot?.war?.squads.get(squad.id));
				for (const state of states) {
					const [right, up] = [SIGN.width / 2 + 10, middle + SIGN.height / 2];
					plate(input, state, wx, wy, wz, pixel, right, up - 6, 26, 26, WHITE);
				}
				if (selected || squad.health < 0.999) {
					healthBar(input, wx, wy, wz, 5, squad.health, 0.78);
				}
			}

			if (preview) {
				const { size, height } = shapeOf(preview.building);
				const sprite = preview.allowed ? "allowed" : "blocked";
				for (let row = 0; row < size; row++) {
					for (let column = 0; column < size; column++) {
						const px = preview.x + column + 0.5;
						const py = preview.y + row + 0.5;
						const tile = preview.blockedTiles?.[row * size + column];
						const sign =
							tile === undefined ? sprite : tile ? "blocked" : "allowed";
						lay(sprites, sign, px, py, 0.96, 0.96, 0, WHITE, 0.95);
					}
				}
				for (const { x: tx, y: ty } of preview.steep ?? []) {
					const isPlot =
						tx >= preview.x &&
						tx < preview.x + size &&
						ty >= preview.y &&
						ty < preview.y + size;
					if (isPlot) continue;
					lay(sprites, "plate", tx + 0.5, ty + 0.5, 1, 1, 0, STEEP, 0.3);
				}
				outline(sprites, preview.x, preview.y, size, eye.distance);
				if (preview.building === "well") {
					waterReach(input, { ...preview, owner: HUMAN }, true);
				}
				if (preview.building === "landing") {
					raftWay(sprites, preview, eye.distance);
				}
				// The preview hides most of its plot, so the sign floats above it as well.
				const x = (preview.x + size / 2) * METERS_PER_TILE;
				const y = baseOf(preview.x, preview.y, size) + height + 1;
				const z = (preview.y + size / 2) * METERS_PER_TILE;
				const pixel = pixelAt(input, x, y, z);
				const verdict = preview.allowed ? "signFree" : "signBlocked";
				plate(input, verdict, x, y, z, pixel, 0, 32, 54, 54, WHITE);
			}

			orders = orders.filter(({ since }) => now - since < ORDER_MS);
			for (const { x, y, kind, since } of orders) {
				const age = clamp((now - since) / ORDER_MS, 0, 1);
				const width =
					Math.max(1.1, eye.distance * 0.014) *
					(1.35 - 0.45 * Math.min(1, age * 3));
				lay(
					sprites,
					kind,
					x,
					y,
					width,
					width,
					0,
					WHITE,
					Math.min(1, (1 - age) * 2.5),
				);
			}
			if (crosshair) {
				const width = Math.max(0.9, eye.distance * 0.014);
				const { x, y } = crosshair;
				// Lies on the ground but keeps upright in the picture.
				const angle = Math.atan2(
					eye.right[2] as number,
					eye.right[0] as number,
				);
				lay(sprites, "crosshair", x, y, width, width, angle, WHITE, 1);
			}

			if (snapshot) {
				const { projectiles, projectileCount } = snapshot;
				// Arrows fly on after the snapshot at the pace of the last ones.
				for (let i = 0; i < projectileCount; i++) {
					const at = i * PROJECTILE.stride;
					const id = projectiles[at + PROJECTILE.id] as number;
					const reached =
						(projectiles[at + PROJECTILE.progress] as number) / 1000;
					const from = progressBefore(previous, id);
					writeArrow(
						arrows,
						ground,
						projectiles,
						at,
						from + (reached - from) * share,
						arrowHeights(snapshot, i, id),
						crown,
						// Too thin to be seen from far away.
						1 + 1.1 * smoothstep(40, 170, eye.distance),
					);
				}
			}
			arrows.upload();
		},
	};
	return marks;
}

function progressBefore(previous: Snapshot | null, id: number): number {
	if (!previous) return 0;
	const { projectiles, projectileCount } = previous;
	for (let i = 0; i < projectileCount; i++) {
		const at = i * PROJECTILE.stride;
		if (projectiles[at + PROJECTILE.id] === id) {
			return (projectiles[at + PROJECTILE.progress] as number) / 1000;
		}
	}
	return 0;
}

const CHEST = 1.4;

function writeArrow(
	{ list }: Batch<"tint">,
	ground: Ground,
	data: Int32Array,
	at: number,
	share: number,
	/** Without it the arrow flies from chest to chest. */
	path: ArrowHeights | null,
	crown: Crown,
	size: number,
): void {
	const tile = (offset: number): number =>
		(data[at + offset] as number) / UNITS_PER_TILE;
	const [x0, y0] = [tile(PROJECTILE.fromX), tile(PROJECTILE.fromY)];
	const [x1, y1] = [tile(PROJECTILE.toX), tile(PROJECTILE.toY)];
	// The simulation knows only the ground below; men on a wall stand higher.
	const [above, below] = [crown.topAt(x0, y0), crown.topAt(x1, y1)];
	const start = path?.start ?? ground.heightAt(x0, y0) + CHEST;
	const end = path?.end ?? ground.heightAt(x1, y1) + CHEST;
	const from = above === null ? start : above + CHEST;
	const to = below === null ? end : below + CHEST;
	const dx = (x1 - x0) * METERS_PER_TILE;
	const dz = (y1 - y0) * METERS_PER_TILE;
	const flat = Math.hypot(dx, dz) || 1;
	const arch = path?.apex ?? flat * 0.14;
	const rise = to - from + arch * 4 * (1 - 2 * share);
	const length = Math.hypot(flat, rise);
	const [fx, fy, fz] = [dx / length, rise / length, dz / length];
	const [rx, rz] = [dz / flat, -dx / flat];
	const slot = list.add();
	const m = slot * 16;
	const { matrix, tint } = list.data;
	matrix.fill(0, m, m + 16);
	matrix[m] = rx;
	matrix[m + 2] = rz;
	matrix[m + 4] = fy * rz;
	matrix[m + 5] = fz * rx - fx * rz;
	matrix[m + 6] = -fy * rx;
	matrix[m + 8] = fx;
	matrix[m + 9] = fy;
	matrix[m + 10] = fz;
	for (let i = 0; i < 11; i++) matrix[m + i] = (matrix[m + i] as number) * size;
	matrix[m + 12] = x0 * METERS_PER_TILE + dx * share;
	matrix[m + 13] = from + (to - from) * share + arch * 4 * share * (1 - share);
	matrix[m + 14] = y0 * METERS_PER_TILE + dz * share;
	matrix[m + 15] = 1;
	tint.fill(1, slot * 4, slot * 4 + 4);
}
