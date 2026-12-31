/** Draws boats, ship mill and carts. Where they are and go says `scenery.ts`. */

import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";
import {
	METERS_PER_TILE,
	type Snapshot,
	type StandingBuilding,
} from "../sim/protocol";
import { Batch, createMesh } from "./batch";
import { type Eye, sphereInView } from "./camera-rig";
import type { Ground } from "./ground";
import type { ModelMesh } from "./model-builder";
import type { QualitySettings } from "./quality";
import { isInFairway } from "./rafts";
import { createRiver } from "./river";
import {
	Carter,
	cartRoute,
	isBuiltUp,
	layOutBoats,
	type Vessel,
} from "./scenery";
import {
	bargeModel,
	CART_REACH,
	CART_WHEEL,
	CART_WHEEL_X,
	cartModel,
	cartWheelModel,
	MILL_AXLE,
	MILL_WHEEL_X,
	millModel,
	OX_HIP,
	OX_LEGS,
	oxLegModel,
	oxModel,
	rowboatModel,
	waterWheelModel,
	wholeCartModel,
} from "./scenery-models";
import { layOutWays } from "./ways";
import type { SizeOf } from "./wear";

type TintBatch = Batch<"tint">;

/** Radians per second: about four turns of the mill wheel in a minute. */
export const MILL_TURN = 0.42;
/** Tiles per second. */
const ROW_SPEED = 0.16;
/** Metres that the ox walks in one swing of its legs, and how far they swing. */
const STRIDE = 1.3;
const SWING = 0.42;
/** Metres outside the picture from which a shadow still falls into it. */
const SHADOW_REACH = 8;
/** From this eye distance on carts are too small to be worth drawing, in metres. */
const CARTS_VISIBLE = 330;
const CARTS_VISIBLE_WEAK = 170;

export interface SceneryView {
	/** Call when buildings were added or removed. */
	settle(buildings: readonly StandingBuilding[]): void;
	/** Looks where people and soldiers are. */
	watch(snapshot: Snapshot): void;
	/** `isStill`: nothing moves by itself, for players who want less motion. */
	update(
		eye: Eye,
		seconds: number,
		settings: QualitySettings,
		isStill: boolean,
	): void;
}

/** Column-major matrix: turned around x by `pitch`, then around y like `writePlacement`. */
export function writePitched(
	target: Float32Array,
	offset: number,
	[sin, cos]: readonly [number, number],
	pitch: number,
	scale: number,
	x: number,
	y: number,
	z: number,
): void {
	const s = Math.sin(pitch) * scale;
	const c = Math.cos(pitch) * scale;
	target[offset] = cos * scale;
	target[offset + 1] = 0;
	target[offset + 2] = -sin * scale;
	target[offset + 3] = 0;
	target[offset + 4] = sin * s;
	target[offset + 5] = c;
	target[offset + 6] = cos * s;
	target[offset + 7] = 0;
	target[offset + 8] = sin * c;
	target[offset + 9] = -s;
	target[offset + 10] = cos * c;
	target[offset + 11] = 0;
	target[offset + 12] = x;
	target[offset + 13] = y;
	target[offset + 14] = z;
	target[offset + 15] = 1;
}

export function createScenery(
	scene: Scene,
	ground: Ground,
	material: StandardMaterial,
	shadows: ShadowGenerator,
	sizeOf: SizeOf,
	castleSize: number,
	{ fineDetail: isStrong }: QualitySettings,
): SceneryView {
	const batches: TintBatch[] = [];
	const make = (name: string, model: ModelMesh, casts = true): TintBatch => {
		const mesh = createMesh(name, model, material, scene);
		mesh.receiveShadows = true;
		const batch = new Batch(mesh, { tint: 4 }, 4);
		batches.push(batch);
		return casts && isStrong ? batch.castShadows(shadows) : batch;
	};
	const place = (
		{ list }: TintBatch,
		heading: readonly [number, number],
		pitch: number,
		scale: number,
		x: number,
		y: number,
		z: number,
	): void => {
		const slot = list.add();
		writePitched(list.data.matrix, slot * 16, heading, pitch, scale, x, y, z);
		list.data.tint.fill(1, slot * 4, slot * 4 + 4);
	};

	const boats = layOutBoats(ground, createRiver(ground));
	const ways = layOutWays(ground, castleSize);
	const mill = boats.mill && make("ship mill", millModel());
	const millWheel = boats.mill && make("mill wheel", waterWheelModel());
	const barge = boats.barge && make("barge", bargeModel());
	const rowboat = boats.rowboats.length > 0 && make("rowboat", rowboatModel());
	const fisherman = boats.course && make("fisherman", rowboatModel(true));
	// Weak graphics get cart and ox in one piece: each part would be a draw call.
	const cart = make("cart", isStrong ? cartModel() : wholeCartModel());
	const parts = isStrong && {
		wheel: make("cart wheel", cartWheelModel()),
		ox: make("ox", oxModel()),
		leg: make("ox leg", oxLegModel()),
	};

	const hidden = new Set<Vessel>();
	let isFishing = true;
	const carters = ground.map.castles.map(() => new Carter(null));
	let last: number | null = null;
	let isSettled = false;

	/** Water carries a hull up and down a little. */
	const drawVessel = (
		batch: TintBatch | false | null,
		vessel: Vessel,
		eye: Eye,
		seconds: number,
	): number | null => {
		if (!batch || hidden.has(vessel)) return null;
		const x = vessel.x * METERS_PER_TILE;
		const z = vessel.y * METERS_PER_TILE;
		const radius = vessel.halfLength * METERS_PER_TILE + 2;
		if (!sphereInView(eye, x, 2, z, radius + SHADOW_REACH)) return null;
		const sway = Math.sin(seconds * 0.9 + vessel.x);
		const lift = 0.025 * Math.sin(seconds * 0.7 + vessel.y);
		const pitch = (0.012 * sway) / vessel.halfLength;
		place(batch, [vessel.sin, vessel.cos], pitch, 1, x, lift, z);
		return lift;
	};

	const drawMill = (eye: Eye, seconds: number): void => {
		const vessel = boats.mill;
		if (!vessel || !millWheel) return;
		const lift = drawVessel(mill, vessel, eye, seconds);
		if (lift === null) return;
		const { sin, cos } = vessel;
		place(
			millWheel,
			[sin, cos],
			seconds * MILL_TURN,
			1,
			vessel.x * METERS_PER_TILE + cos * MILL_WHEEL_X,
			MILL_AXLE + lift,
			vessel.y * METERS_PER_TILE - sin * MILL_WHEEL_X,
		);
	};

	/** The fisherman stays at home when rafts would meet him anywhere on his round. */
	const crossesFairway = (buildings: readonly StandingBuilding[]): boolean => {
		const { course } = boats;
		if (!course) return false;
		for (let at = 0; at < course.length; at++) {
			const boat = {
				...course.at(at),
				sin: 0,
				cos: 1,
				halfLength: 0.5,
				halfWidth: 0.5,
			};
			if (isInFairway(boat, buildings, ground.map, sizeOf)) return true;
		}
		return false;
	};

	const drawFisherman = (eye: Eye, seconds: number): void => {
		const { course } = boats;
		if (!course || !fisherman || !isFishing) return;
		const at = seconds * ROW_SPEED;
		const here = course.at(at);
		const x = here.x * METERS_PER_TILE;
		const z = here.y * METERS_PER_TILE;
		if (!sphereInView(eye, x, 0, z, 4)) return;
		const heading = headingOf(course.at(at - 0.4), course.at(at + 0.4));
		const sway = 0.012 * Math.sin(seconds * 1.3);
		place(fisherman, heading, sway, 1, x, 0, z);
	};

	const drawCart = (carter: Carter): void => {
		const { shown } = carter;
		if (shown <= 0) return;
		const front = carter.place();
		const back = carter.place(-CART_REACH / METERS_PER_TILE);
		const frontY = ground.bedAt(front.x, front.y);
		const backY = ground.bedAt(back.x, back.y);
		const heading = headingOf(back, front);
		const pitch = -Math.atan2(frontY - backY, CART_REACH);
		const x = back.x * METERS_PER_TILE;
		const z = back.y * METERS_PER_TILE;
		place(cart, heading, pitch, shown, x, backY, z);
		if (!parts) return;
		const [sin, cos] = heading;
		const rolled = (carter.at * METERS_PER_TILE) / CART_WHEEL;
		for (const side of [-CART_WHEEL_X, CART_WHEEL_X]) {
			place(
				parts.wheel,
				heading,
				rolled,
				shown,
				x + cos * side * shown,
				backY + CART_WHEEL * shown,
				z - sin * side * shown,
			);
		}
		const walks = headingOf(carter.place(-0.2), carter.place(0.2));
		const oxX = front.x * METERS_PER_TILE;
		const oxZ = front.y * METERS_PER_TILE;
		place(parts.ox, walks, pitch, shown, oxX, frontY, oxZ);
		const phase = (carter.at * METERS_PER_TILE * 2 * Math.PI) / STRIDE;
		for (const [i, [side, along]] of OX_LEGS.entries()) {
			// Legs across from each other step together.
			const swing = Math.sin(phase + (i === 0 || i === 3 ? 0 : Math.PI));
			place(
				parts.leg,
				walks,
				swing * SWING * 0.5,
				shown,
				oxX + (walks[1] * side + walks[0] * along) * shown,
				frontY + (OX_HIP - Math.sin(pitch) * along) * shown,
				oxZ + (walks[1] * along - walks[0] * side) * shown,
			);
		}
	};

	return {
		settle(buildings) {
			hidden.clear();
			for (const vessel of [boats.mill, boats.barge, ...boats.rowboats]) {
				if (
					vessel &&
					(isBuiltUp(vessel, buildings, sizeOf) ||
						isInFairway(vessel, buildings, ground.map, sizeOf))
				)
					hidden.add(vessel);
			}
			isFishing = !crossesFairway(buildings);
			for (const [owner, carter] of carters.entries()) {
				carter.reroute(cartRoute(ground, ways, buildings, sizeOf, owner));
				// At the start of a match the carts are on their way already.
				if (!isSettled) carter.start(0.12);
			}
			isSettled = true;
		},
		watch(snapshot) {
			for (const carter of carters) carter.watch(snapshot);
		},
		update(eye, now, { fineDetail }, isStill) {
			const seconds = isStill ? 0 : now;
			const passed = last === null ? 0 : now - last;
			last = now;
			for (const { list } of batches) list.begin();
			drawMill(eye, seconds);
			if (boats.barge) drawVessel(barge, boats.barge, eye, seconds);
			for (const vessel of boats.rowboats) {
				drawVessel(rowboat, vessel, eye, seconds);
			}
			// The weakest graphics do without what moves far away from the own castle.
			if (fineDetail) drawFisherman(eye, seconds);
			for (const [owner, carter] of carters.entries()) {
				if (owner > 0 && !fineDetail) break;
				const { x, y } = carter.place();
				const isSeen =
					eye.distance < (fineDetail ? CARTS_VISIBLE : CARTS_VISIBLE_WEAK) &&
					sphereInView(
						eye,
						x * METERS_PER_TILE,
						ground.bedAt(x, y),
						y * METERS_PER_TILE,
						7,
					);
				// After a pause of the page nothing jumps.
				carter.advance(Math.min(0.1, Math.max(0, passed)), isSeen, isStill);
				if (isSeen) drawCart(carter);
			}
			for (const batch of batches) batch.upload();
		},
	};
}

function headingOf(
	from: { x: number; y: number },
	to: { x: number; y: number },
): [number, number] {
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	const length = Math.hypot(dx, dy) || 1;
	return [dx / length, dy / length];
}
