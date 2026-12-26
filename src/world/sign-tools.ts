/** How signs are laid on the ground and held up towards the viewer. */

import { METERS_PER_TILE } from "../sim/protocol";
import type { Eye } from "./camera-rig";
import type { Ground } from "./ground";
import type { SpriteName } from "./sprite-atlas";
import type { SpriteLayer } from "./sprites";
import type { WayPoint } from "./ways";

export type Tone = readonly [number, number, number];

const LIFT = 0.12;

export interface GroundSigns {
	/** Lays a sign of `width` by `depth` tiles on the ground, tilted with the slope. */
	lay(
		layer: SpriteLayer,
		sprite: SpriteName,
		x: number,
		y: number,
		width: number,
		depth: number,
		angle: number,
		tone: Tone,
		alpha: number,
	): void;
	/** A line from point to point, `width` tiles wide. */
	stroke(
		layer: SpriteLayer,
		sprite: SpriteName,
		from: WayPoint,
		to: WayPoint,
		width: number,
		tone: Tone,
		alpha: number,
	): void;
}

export function createGroundSigns(ground: Ground): GroundSigns {
	const right = new Float64Array(3);
	const up = new Float64Array(3);
	const lay: GroundSigns["lay"] = (
		layer,
		sprite,
		x,
		y,
		width,
		depth,
		angle,
		tone,
		alpha,
	) => {
		const sin = Math.sin(angle);
		const cos = Math.cos(angle);
		const slope = (dx: number, dy: number, reach: number): number =>
			(ground.heightAt(x + dx * reach, y + dy * reach) -
				ground.heightAt(x - dx * reach, y - dy * reach)) /
			(2 * reach * METERS_PER_TILE);
		right[0] = cos;
		right[1] = slope(cos, sin, width / 2);
		right[2] = sin;
		// Up in the picture is away from the viewer.
		up[0] = sin;
		up[1] = slope(sin, -cos, depth / 2);
		up[2] = -cos;
		layer.add(
			sprite,
			x * METERS_PER_TILE,
			Math.max(0, ground.heightAt(x, y)) + LIFT,
			y * METERS_PER_TILE,
			right,
			width * METERS_PER_TILE,
			up,
			depth * METERS_PER_TILE,
			tone[0],
			tone[1],
			tone[2],
			alpha,
		);
	};
	return {
		lay,
		stroke(layer, sprite, from, to, width, tone, alpha) {
			const [dx, dy] = [to.x - from.x, to.y - from.y];
			lay(
				layer,
				sprite,
				(from.x + to.x) / 2,
				(from.y + to.y) / 2,
				Math.hypot(dx, dy),
				width,
				Math.atan2(dy, dx),
				tone,
				alpha,
			);
		},
	};
}

/** Edge length in metres of one CSS pixel at a point. */
export function pixelAt(
	{ eye, viewHeight }: { eye: Eye; viewHeight: number },
	x: number,
	y: number,
	z: number,
): number {
	const depth =
		(x - (eye.position[0] as number)) * (eye.forward[0] as number) +
		(y - (eye.position[1] as number)) * (eye.forward[1] as number) +
		(z - (eye.position[2] as number)) * (eye.forward[2] as number);
	return (Math.max(1, depth) * 2 * eye.tanY) / viewHeight;
}

/** Rectangle on the screen above everything, moved from the point by CSS pixels. */
export function plate(
	{ eye, sprites }: { eye: Eye; sprites: { overlay: SpriteLayer } },
	sprite: SpriteName,
	x: number,
	y: number,
	z: number,
	pixel: number,
	shiftX: number,
	shiftY: number,
	width: number,
	height: number,
	tone: Tone,
): void {
	const { right: r, up: u } = eye;
	const a = shiftX * pixel;
	const b = shiftY * pixel;
	sprites.overlay.add(
		sprite,
		x + (r[0] as number) * a + (u[0] as number) * b,
		y + (r[1] as number) * a + (u[1] as number) * b,
		z + (r[2] as number) * a + (u[2] as number) * b,
		r,
		width * pixel,
		u,
		height * pixel,
		tone[0],
		tone[1],
		tone[2],
		1,
	);
}
