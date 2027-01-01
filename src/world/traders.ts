/** Strange merchants who pay toll, carts on their way over land, and markets on their day. */
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Scene } from "@babylonjs/core/scene";
import {
	type Houses,
	HUMAN,
	type KindSize,
	METERS_PER_TILE,
	type Snapshot,
	type StandingBuilding,
} from "../sim/protocol";
import { Batch, createMesh } from "./batch";
import { type Eye, sphereInView } from "./camera-rig";
import type { Ground } from "./ground";
import { clothOf } from "./houses";
import type { ModelMesh } from "./model-builder";
import { raftModel } from "./raft-models";
import { betweenStates, offPier } from "./rafts";
import {
	CART_REACH,
	CART_WHEEL,
	CART_WHEEL_X,
	cartWheelModel,
	OX_HIP,
	OX_LEGS,
	oxLegModel,
	oxModel,
} from "./scenery-models";
import { writePitched } from "./scenery-view";
import { freightCartModel, marketDayModel, tiltModel } from "./trader-models";

/** Undyed grey cloth: merchants belong to no house. */
const GREY = [0.4, 0.4, 0.38] as const;
/** Metres that an ox makes with two steps, and how far its legs swing. */
const STRIDE = 1.5;
const SWING = 0.45;
/** Metres in a second, as in the simulation: a tile in ten steps. */
const CART_SPEED = METERS_PER_TILE;
/** From this eye distance on, in metres, nobody sees a cart. */
const CARTS_VISIBLE = 420;

export interface WagonPlace {
	id: number;
	/** `null` for a strange merchant. */
	owner: number | null;
	isCart: boolean;
	isMoving: boolean;
	/** Tiles. */
	x: number;
	y: number;
	sin: number;
	cos: number;
}

/** Where they are between two snapshots, `share` of the way from one to the next. */
export function wagonPlaces(
	snapshot: Pick<Snapshot, "commerce" | "buildings"> | null,
	previous: Pick<Snapshot, "commerce"> | null,
	share: number,
	sizeOf: KindSize,
): WagonPlace[] {
	return (snapshot?.commerce?.wagons ?? []).map((wagon) => {
		const before =
			previous?.commerce?.wagons.find(({ id }) => id === wagon.id) ?? wagon;
		const { x, y, sin, cos } = betweenStates(wagon, before, share);
		const { id, owner, isCart } = wagon;
		const place = isCart
			? { x, y }
			: offPier(null, x, y, snapshot?.buildings ?? [], sizeOf);
		const isMoving = before.x !== wagon.x || before.y !== wagon.y;
		return { id, owner, isCart, isMoving, ...place, sin, cos };
	});
}

/** The markets whose day it is. */
export function festivePlaces(
	snapshot: Pick<Snapshot, "commerce" | "buildings"> | null,
): StandingBuilding[] {
	const day = snapshot?.commerce?.day;
	if (!snapshot || !day) return [];
	return snapshot.buildings.filter(
		({ kind, owner, progress }) =>
			kind === "market" &&
			progress >= 1 &&
			(owner === HUMAN ? day.ticksLeft : day.foeTicksLeft) > 0,
	);
}

export interface Traders {
	/** `isStill`: nothing moves by itself, for players who want less motion. */
	update(
		eye: Eye,
		seconds: number,
		places: readonly WagonPlace[],
		markets: readonly StandingBuilding[],
		isStill: boolean,
	): void;
}

export interface MarketPlots {
	/** Tiles of the edge of a market. */
	size: number;
	/** Where its front looks. */
	angleOf(market: StandingBuilding): number;
	/** Metres. */
	footOf(market: StandingBuilding): number;
}

export function createTraders(
	scene: Scene,
	ground: Ground,
	material: StandardMaterial,
	shadows: ShadowGenerator,
	houses: Houses,
	plots: MarketPlots,
): Traders {
	const batches: Batch<"tint">[] = [];
	const make = (name: string, model: ModelMesh): Batch<"tint"> => {
		const mesh = createMesh(name, model, material, scene);
		mesh.receiveShadows = true;
		const batch = new Batch(mesh, { tint: 4 }, 4).castShadows(shadows);
		batches.push(batch);
		return batch;
	};
	const raft = make("merchant raft", raftModel());
	const tilt = make("merchant tilt", tiltModel());
	const cart = make("freight cart", freightCartModel());
	const wheel = make("freight wheel", cartWheelModel());
	const ox = make("freight ox", oxModel());
	const leg = make("freight leg", oxLegModel());
	const day = make("market day", marketDayModel(plots.size * METERS_PER_TILE));

	type Rgb = readonly [number, number, number];
	const WHITE: Rgb = [1, 1, 1];
	const put = (
		{ list }: Batch<"tint">,
		heading: readonly [number, number],
		pitch: number,
		[x, y, z]: Rgb,
		[r, g, b]: Rgb = WHITE,
	): void => {
		const slot = list.add();
		writePitched(list.data.matrix, slot * 16, heading, pitch, 1, x, y, z);
		list.data.tint.set([r, g, b, 1], slot * 4);
	};

	const drawCart = (place: WagonPlace, seconds: number, color: Rgb): void => {
		const { sin, cos } = place;
		const heading = [sin, cos] as const;
		// The place is the middle between axle and ox.
		const half = CART_REACH / 2;
		const at = (along: number): Rgb => {
			const x = place.x * METERS_PER_TILE + sin * along;
			const z = place.y * METERS_PER_TILE + cos * along;
			const y = ground.heightAt(x / METERS_PER_TILE, z / METERS_PER_TILE);
			return [x, y, z];
		};
		const [back, front] = [at(-half), at(half)];
		const pitch = -Math.atan2(front[1] - back[1], CART_REACH);
		const way = place.isMoving ? seconds * CART_SPEED : 0;
		put(cart, heading, pitch, back, color);
		for (const side of [-CART_WHEEL_X, CART_WHEEL_X]) {
			put(wheel, heading, (way / CART_WHEEL) % (2 * Math.PI), [
				back[0] + cos * side,
				back[1] + CART_WHEEL,
				back[2] - sin * side,
			]);
		}
		put(ox, heading, pitch, front);
		const phase = (way * 2 * Math.PI) / STRIDE;
		for (const [i, [side, along]] of OX_LEGS.entries()) {
			// Legs across from each other step together.
			const swing = Math.sin(phase + (i === 0 || i === 3 ? 0 : Math.PI));
			put(leg, heading, place.isMoving ? swing * SWING : 0, [
				front[0] + cos * side + sin * along,
				front[1] + OX_HIP - Math.sin(pitch) * along,
				front[2] + cos * along - sin * side,
			]);
		}
	};

	return {
		update(eye, seconds, places, markets, isStill) {
			for (const { list } of batches) list.begin();
			for (const place of places) {
				const [x, z] = [place.x * METERS_PER_TILE, place.y * METERS_PER_TILE];
				const height = ground.heightAt(place.x, place.y);
				if (!sphereInView(eye, x, Math.max(1, height), z, 12)) continue;
				const color =
					place.owner === null
						? GREY
						: clothOf(place.owner, eye.distance, houses);
				if (place.isCart) {
					if (eye.distance < CARTS_VISIBLE) drawCart(place, seconds, color);
					continue;
				}
				const lift = isStill ? 0 : 0.03 * Math.sin(seconds * 0.8 + place.id);
				const heading = [place.sin, place.cos] as const;
				put(raft, heading, 0, [x, lift, z], color);
				put(tilt, heading, 0, [x, lift, z], color);
			}
			for (const market of markets) {
				const x = (market.x + plots.size / 2) * METERS_PER_TILE;
				const z = (market.y + plots.size / 2) * METERS_PER_TILE;
				const foot = plots.footOf(market);
				if (!sphereInView(eye, x, foot + 2, z, 14)) continue;
				const angle = plots.angleOf(market);
				const heading = [Math.sin(angle), Math.cos(angle)] as const;
				const color = clothOf(market.owner, eye.distance, houses);
				put(day, heading, 0, [x, foot, z], color);
			}
			for (const batch of batches) batch.upload();
		},
	};
}
