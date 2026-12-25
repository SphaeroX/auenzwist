/** Camera above a point on the ground: position, movement and projection. */

import { METERS_PER_TILE } from "../sim/protocol";
import { clamp, mix, smoothstep } from "./noise";
import type { CameraPose, Ride } from "./view";

const DEGREE = Math.PI / 180;
/** Metres from the eye to the target. */
const FAR_DISTANCE = 215;
const NEAR_DISTANCE = 22;
const FAR_PITCH = 45 * DEGREE;
const NEAR_PITCH = 25 * DEGREE;
export const FIELD_OF_VIEW = 32 * DEGREE;
/** Over roofs the eye rises up to this angle, in steps. */
const STEEPEST = 68 * DEGREE;
const PITCH_STEP = 2 * DEGREE;
/** Share of the line of sight, from the eye on, that has to be free of buildings. */
const FREE_SHARE = 0.5;
/** Metres that the eye keeps from walls and roofs. */
const WALL_GAP = 2;
const ROOF_GAP = 1.2;
/** Time constant of gliding movements in ms. */
const GLIDE = 90;
/** Slower than the rest, so that the picture does not nod while it is moved over roofs. */
const RISE = 200;
/** Zoom of a new view. */
export const START_ZOOM = 0.45;
/** Share of the way farther back than that by which the target keeps off the edge. */
const EDGE_SHARE = 0.12;

/** Change of the zoom that shows everything `scale` times as large. */
export function zoomForScale(scale: number): number {
	return Math.log(scale) / Math.log(FAR_DISTANCE / NEAR_DISTANCE);
}

function distanceAt(zoom: number): number {
	return FAR_DISTANCE * (NEAR_DISTANCE / FAR_DISTANCE) ** zoom;
}

/** Tiles that the target keeps from the edge, so that a far view is not half empty. */
function marginAt(zoom: number): number {
	const farther = Math.max(0, distanceAt(zoom) - distanceAt(START_ZOOM));
	return (farther * EDGE_SHARE) / METERS_PER_TILE;
}

export interface HeightSource {
	/** Metres at a point in tiles. */
	heightAt(x: number, y: number): number;
}

/** Position and axes in metres, right-handed, y up. All arrays are reused. */
export interface Eye {
	position: Float64Array;
	right: Float64Array;
	up: Float64Array;
	forward: Float64Array;
	/** Column-major, world to camera. */
	viewMatrix: Float32Array<ArrayBuffer>;
	tanX: number;
	tanY: number;
	near: number;
	far: number;
	/** Metres to the target. */
	distance: number;
}

/** Upright box in metres that the eye must not enter; `top` above zero. */
export interface Obstacle {
	x0: number;
	x1: number;
	z0: number;
	z1: number;
	top: number;
}

export interface GroundPoint {
	x: number;
	y: number;
}

export class CameraRig {
	readonly eye: Eye = {
		position: new Float64Array(3),
		right: new Float64Array(3),
		up: new Float64Array(3),
		forward: new Float64Array(3),
		viewMatrix: new Float32Array(16),
		tanX: 1,
		tanY: Math.tan(FIELD_OF_VIEW / 2),
		near: 2,
		far: 700,
		distance: 0,
	};
	private width = 1;
	private height = 1;
	private x: number;
	private y: number;
	private angle = 0;
	private zoomLevel = START_ZOOM;
	private goalX: number;
	private goalY: number;
	private goalZoom = START_ZOOM;
	/** Ground point that a zoom keeps in its place on the screen. */
	private anchor: {
		point: GroundPoint;
		screenX: number;
		screenY: number;
	} | null = null;
	private last: number | null = null;
	/** Slow journey under way: where it began and the time since. */
	private ride: {
		x: number;
		y: number;
		zoom: number;
		passed: number;
		ms: number;
	} | null = null;
	private isTravelling = false;
	/** What the eye rises above. */
	obstacles: readonly Obstacle[] = [];
	/** Radians by which the eye looks down more steeply because of buildings. */
	private lift = 0;
	private readonly ray = new Float64Array(3);

	constructor(
		private readonly ground: HeightSource,
		private readonly map: { width: number; height: number },
	) {
		this.x = this.goalX = map.width / 2;
		this.y = this.goalY = map.height / 2;
		this.place();
	}

	setViewport(width: number, height: number): void {
		this.width = Math.max(1, width);
		this.height = Math.max(1, height);
		this.eye.tanX = (this.eye.tanY * this.width) / this.height;
		this.place();
	}

	/** The zoom is the one it glides to, so that whoever wants another counts from there. */
	pose(): CameraPose {
		const { x, y, angle, goalZoom: zoom, isTravelling } = this;
		return { x, y, angle, zoom, isTravelling };
	}

	lookAt(x: number, y: number, instant = false, ride?: Ride): void {
		this.anchor = null;
		this.ride = null;
		this.isTravelling = !instant;
		if (ride) {
			this.goalZoom = clamp(ride.zoom, 0, 1);
			if (instant) this.zoomLevel = this.goalZoom;
			else {
				const { x, y, zoomLevel: zoom } = this;
				this.ride = { x, y, zoom, passed: 0, ms: ride.ms };
			}
		}
		const margin = marginAt(instant ? this.zoomLevel : this.goalZoom);
		this.goalX = clamp(x, margin, this.map.width - margin);
		this.goalY = clamp(y, margin, this.map.height - margin);
		if (!instant) return;
		this.x = this.goalX;
		this.y = this.goalY;
		this.place();
	}

	rotate(radians: number): void {
		this.anchor = null;
		if (this.ride) {
			this.ride = null;
			this.isTravelling = false;
			this.goalX = this.x;
			this.goalY = this.y;
			this.goalZoom = this.zoomLevel;
		}
		const turn = 2 * Math.PI;
		this.angle = (((this.angle + radians) % turn) + turn) % turn;
		this.place();
	}

	/** Moves the ground with the pointer, like a map under the hand. */
	pan(deltaX: number, deltaY: number): void {
		const middleX = this.width / 2;
		const middleY = this.height / 2;
		const from = this.groundAt(middleX, middleY);
		const to = this.groundAt(middleX + deltaX, middleY + deltaY);
		if (!from || !to) return;
		this.lookAt(this.x + from.x - to.x, this.y + from.y - to.y, true);
		// The target may lie higher or lower than before.
		const now = this.groundAt(middleX + deltaX, middleY + deltaY);
		if (now) {
			this.lookAt(this.x + from.x - now.x, this.y + from.y - now.y, true);
		}
	}

	zoom(amount: number, screenX?: number, screenY?: number): void {
		this.goalZoom = clamp(this.goalZoom + amount, 0, 1);
		this.goalX = this.x;
		this.goalY = this.y;
		this.anchor = null;
		this.ride = null;
		this.isTravelling = false;
		if (screenX === undefined || screenY === undefined) return;
		const point = this.groundAt(screenX, screenY);
		if (point) this.anchor = { point, screenX, screenY };
	}

	/** Moves on gliding changes. */
	update(now: number): void {
		const step = this.last === null ? 0 : clamp(now - this.last, 0, 100);
		this.last = now;
		const share = 1 - Math.exp(-step / GLIDE);
		const zooming = Math.abs(this.goalZoom - this.zoomLevel) > 1e-4;
		const moving =
			Math.abs(this.goalX - this.x) + Math.abs(this.goalY - this.y) > 1e-3;
		if (this.ride) this.travel(this.ride, step);
		else if (zooming)
			this.zoomLevel = mix(this.zoomLevel, this.goalZoom, share);
		else this.zoomLevel = this.goalZoom;
		if (moving && !this.ride) {
			this.x = mix(this.x, this.goalX, share);
			this.y = mix(this.y, this.goalY, share);
		}
		if (!this.ride) {
			this.keepOnMap();
			this.isTravelling &&= moving;
		}
		const lift = this.neededLift();
		const isFirst = step === 0 && this.lift === 0;
		this.lift = isFirst
			? lift
			: mix(this.lift, lift, 1 - Math.exp(-step / RISE));
		if (Math.abs(this.lift - lift) < 1e-4) this.lift = lift;
		this.place();
		if (!this.anchor) return;
		const { point, screenX, screenY } = this.anchor;
		const drifted = this.groundAt(screenX, screenY);
		if (drifted) {
			const { anchor } = this;
			this.lookAt(
				this.x + point.x - drifted.x,
				this.y + point.y - drifted.y,
				true,
			);
			this.anchor = zooming ? anchor : null;
		}
	}

	/** From farther away the target has to keep more distance from the edge. */
	private keepOnMap(): void {
		const margin = marginAt(this.zoomLevel);
		const { width, height } = this.map;
		this.x = clamp(this.x, margin, width - margin);
		this.y = clamp(this.y, margin, height - margin);
		const goal = marginAt(this.goalZoom);
		this.goalX = clamp(this.goalX, goal, width - goal);
		this.goalY = clamp(this.goalY, goal, height - goal);
	}

	private travel(ride: NonNullable<CameraRig["ride"]>, step: number): void {
		ride.passed += step;
		const share = smoothstep(0, ride.ms, ride.passed);
		this.x = mix(ride.x, this.goalX, share);
		this.y = mix(ride.y, this.goalY, share);
		this.zoomLevel = mix(ride.zoom, this.goalZoom, share);
		if (share === 1) this.ride = null;
	}

	private get distance(): number {
		return distanceAt(this.zoomLevel);
	}

	private get pitch(): number {
		return mix(FAR_PITCH, NEAR_PITCH, this.zoomLevel);
	}

	/** The smallest rise that keeps buildings out of the first part of the view. */
	private neededLift(): number {
		if (this.obstacles.length === 0) return 0;
		const { distance, pitch } = this;
		const [x, z] = [this.x * METERS_PER_TILE, this.y * METERS_PER_TILE];
		const near = this.obstacles.filter(
			({ x0, x1, z0, z1 }) =>
				x > x0 - distance - WALL_GAP &&
				x < x1 + distance + WALL_GAP &&
				z > z0 - distance - WALL_GAP &&
				z < z1 + distance + WALL_GAP,
		);
		if (near.length === 0) return 0;
		const base = Math.max(0, this.ground.heightAt(this.x, this.y));
		const [sin, cos] = [Math.sin(this.angle), Math.cos(this.angle)];
		const samples = 8;
		const isFree = (angle: number): boolean => {
			for (let i = 0; i <= samples; i++) {
				const back = distance * (1 - (FREE_SHARE * i) / samples);
				const flat = back * Math.cos(angle);
				const [px, pz] = [x - sin * flat, z + cos * flat];
				const py = base + back * Math.sin(angle);
				for (const { x0, x1, z0, z1, top } of near) {
					if (
						py < top + ROOF_GAP &&
						px > x0 - WALL_GAP &&
						px < x1 + WALL_GAP &&
						pz > z0 - WALL_GAP &&
						pz < z1 + WALL_GAP
					) {
						return false;
					}
				}
			}
			return true;
		};
		let angle = pitch;
		while (angle < STEEPEST && !isFree(angle)) angle += PITCH_STEP;
		return Math.min(angle, STEEPEST) - pitch;
	}

	private place(): void {
		const { eye, distance } = this;
		const pitch = this.pitch + this.lift;
		const sinAngle = Math.sin(this.angle);
		const cosAngle = Math.cos(this.angle);
		const sinPitch = Math.sin(pitch);
		const cosPitch = Math.cos(pitch);
		const { position, right, up, forward, viewMatrix } = eye;
		right[0] = cosAngle;
		right[1] = 0;
		right[2] = sinAngle;
		up[0] = sinAngle * sinPitch;
		up[1] = cosPitch;
		up[2] = -cosAngle * sinPitch;
		forward[0] = sinAngle * cosPitch;
		forward[1] = -sinPitch;
		forward[2] = -cosAngle * cosPitch;
		const targetHeight = Math.max(0, this.ground.heightAt(this.x, this.y));
		position[0] = this.x * METERS_PER_TILE - (forward[0] as number) * distance;
		position[1] = targetHeight - (forward[1] as number) * distance;
		position[2] = this.y * METERS_PER_TILE - (forward[2] as number) * distance;
		eye.distance = distance;
		eye.near = Math.max(1, distance * 0.15);
		let shiftX = 0;
		let shiftY = 0;
		let shiftZ = 0;
		for (let axis = 0; axis < 3; axis++) {
			const r = right[axis] as number;
			const u = up[axis] as number;
			const f = forward[axis] as number;
			const p = position[axis] as number;
			viewMatrix[axis * 4] = r;
			viewMatrix[axis * 4 + 1] = u;
			viewMatrix[axis * 4 + 2] = -f;
			shiftX -= r * p;
			shiftY -= u * p;
			shiftZ += f * p;
		}
		viewMatrix[12] = shiftX;
		viewMatrix[13] = shiftY;
		viewMatrix[14] = shiftZ;
		viewMatrix[15] = 1;
	}

	/** `height` in metres above zero. */
	toScreen(x: number, y: number, height: number): GroundPoint | null {
		const { position, right, up, forward, tanX, tanY, near } = this.eye;
		const dx = x * METERS_PER_TILE - (position[0] as number);
		const dy = height - (position[1] as number);
		const dz = y * METERS_PER_TILE - (position[2] as number);
		const along = (axis: Float64Array): number =>
			dx * (axis[0] as number) +
			dy * (axis[1] as number) +
			dz * (axis[2] as number);
		const depth = along(forward);
		if (depth < near * 0.5) return null;
		return {
			x: (along(right) / depth / tanX / 2 + 0.5) * this.width,
			y: (0.5 - along(up) / depth / tanY / 2) * this.height,
		};
	}

	/** Direction from the eye through a pixel. Reuses its array. */
	rayThrough(screenX: number, screenY: number): Float64Array {
		const { right, up, forward, tanX, tanY } = this.eye;
		const u = ((screenX / this.width) * 2 - 1) * tanX;
		const v = (1 - (screenY / this.height) * 2) * tanY;
		for (let axis = 0; axis < 3; axis++) {
			this.ray[axis] =
				(forward[axis] as number) +
				(right[axis] as number) * u +
				(up[axis] as number) * v;
		}
		return this.ray;
	}

	groundAt(screenX: number, screenY: number): GroundPoint | null {
		const ray = this.rayThrough(screenX, screenY);
		const { position, far } = this.eye;
		const [ox, oy, oz] = [
			(position[0] as number) / METERS_PER_TILE,
			position[1] as number,
			(position[2] as number) / METERS_PER_TILE,
		];
		const [dx, dy, dz] = [
			(ray[0] as number) / METERS_PER_TILE,
			ray[1] as number,
			(ray[2] as number) / METERS_PER_TILE,
		];
		const above = (t: number): number =>
			oy + dy * t - this.ground.heightAt(ox + dx * t, oz + dz * t);
		let low = 0;
		let high = 0;
		const stride = this.eye.distance / 60;
		for (let t = stride; t < far * 1.5; t += stride) {
			if (above(t) <= 0) {
				high = t;
				break;
			}
			low = t;
		}
		if (high === 0) return null;
		for (let i = 0; i < 24; i++) {
			const middle = (low + high) / 2;
			if (above(middle) > 0) low = middle;
			else high = middle;
		}
		return { x: ox + dx * high, y: oz + dz * high };
	}
}

/** False if the sphere (metres) lies completely outside the picture. Does not allocate. */
export function sphereInView(
	eye: Eye,
	x: number,
	y: number,
	z: number,
	radius: number,
): boolean {
	const { position, right, up, forward, tanX, tanY } = eye;
	const dx = x - (position[0] as number);
	const dy = y - (position[1] as number);
	const dz = z - (position[2] as number);
	const depth =
		dx * (forward[0] as number) +
		dy * (forward[1] as number) +
		dz * (forward[2] as number);
	if (depth < -radius || depth > eye.far + radius) return false;
	const across = Math.abs(
		dx * (right[0] as number) +
			dy * (right[1] as number) +
			dz * (right[2] as number),
	);
	if (across > depth * tanX + radius * Math.sqrt(1 + tanX * tanX)) return false;
	const upwards = Math.abs(
		dx * (up[0] as number) + dy * (up[1] as number) + dz * (up[2] as number),
	);
	return upwards <= depth * tanY + radius * Math.sqrt(1 + tanY * tanY);
}
