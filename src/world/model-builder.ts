/**
 * Builds meshes from simple solids. Metres, right-handed, y up, triangles counter-clockwise
 * seen from outside.
 */

import { LAYER_METERS, type Layer, layerIndex } from "./surface-layers";

export type Vec3 = readonly [x: number, y: number, z: number];

export interface ModelMesh {
	/** 3 floats per vertex. */
	positions: Float32Array<ArrayBuffer>;
	normals: Float32Array<ArrayBuffer>;
	/** RGBA, factor on the surface texture. */
	colors: Float32Array<ArrayBuffer>;
	/** Texture u, v, layer, and 1 where the house color applies. */
	details: Float32Array<ArrayBuffer>;
	indices: Uint16Array<ArrayBuffer>;
}

export interface Surface {
	layer: Layer;
	color?: Vec3;
	/** Dyed in the color of the house. */
	house?: boolean;
}

export interface LatheRing {
	y: number;
	x: number;
	z: number;
	/** Radii across and in depth. */
	rx: number;
	rz: number;
	surface: Surface;
	/** Surface of the side that looks to +z, if different. */
	front?: Surface;
}

/** Ring of a body that lies along its way: across is x, `up` leads in the plane beside it. */
export interface LoftRing {
	at: Vec3;
	up: readonly [y: number, z: number];
	/** Radii across, upwards and downwards. */
	rx: number;
	top: number;
	low: number;
	surface: Surface;
	/** Surface of the upper side, if different. */
	back?: Surface;
}

/** Column-major 3x4: three axes and the origin. */
type Frame = readonly number[];
const IDENTITY: Frame = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const WHITE: Vec3 = [1, 1, 1];
/** Walls get darker towards the ground, up to this height. */
const FOOT_HEIGHT = 0.7;
const FOOT_SHADE = 0.74;

const FACES: readonly {
	corners: readonly Vec3[];
	up: 0 | 1 | 2;
	side: 0 | 2 | 1;
}[] = [
	{
		corners: [
			[1, -1, 1],
			[1, -1, -1],
			[1, 1, -1],
			[1, 1, 1],
		],
		side: 2,
		up: 1,
	},
	{
		corners: [
			[-1, -1, -1],
			[-1, -1, 1],
			[-1, 1, 1],
			[-1, 1, -1],
		],
		side: 2,
		up: 1,
	},
	{
		corners: [
			[-1, 1, 1],
			[1, 1, 1],
			[1, 1, -1],
			[-1, 1, -1],
		],
		side: 0,
		up: 2,
	},
	{
		corners: [
			[-1, -1, -1],
			[1, -1, -1],
			[1, -1, 1],
			[-1, -1, 1],
		],
		side: 0,
		up: 2,
	},
	{
		corners: [
			[-1, -1, 1],
			[1, -1, 1],
			[1, 1, 1],
			[-1, 1, 1],
		],
		side: 0,
		up: 1,
	},
	{
		corners: [
			[1, -1, -1],
			[-1, -1, -1],
			[-1, 1, -1],
			[1, 1, -1],
		],
		side: 0,
		up: 1,
	},
];

export interface BoxOptions {
	/** Turns around the axes in radians, z first, then x, then y. */
	turn?: Vec3;
	/** Leaves the bottom out. */
	open?: boolean;
	/** Factor on the size of the top. */
	taper?: number;
}

export class ModelBuilder {
	/** `foot` darkens walls near the ground. */
	constructor(private readonly foot = true) {}

	private readonly positions: number[] = [];
	private readonly normals: number[] = [];
	private readonly colors: number[] = [];
	private readonly details: number[] = [];
	private readonly indices: number[] = [];
	private frame: Frame = IDENTITY;
	/** Shifts the texture per part, so that equal parts do not look alike. */
	private shift = 0;

	/** Runs `build` in a frame that is moved and turned around y. */
	at(x: number, y: number, z: number, yaw: number, build: () => void): this {
		const before = this.frame;
		this.frame = this.turned([x, y, z], [0, yaw, 0]);
		build();
		this.frame = before;
		return this;
	}

	private turned([x, y, z]: Vec3, [ax, ay, az]: Vec3): Frame {
		const [cx, sx] = [Math.cos(ax), Math.sin(ax)];
		const [cy, sy] = [Math.cos(ay), Math.sin(ay)];
		const [cz, sz] = [Math.cos(az), Math.sin(az)];
		// Ry * Rx * Rz, column by column.
		const local = [
			cy * cz + sy * sx * sz,
			cx * sz,
			-sy * cz + cy * sx * sz,
			-cy * sz + sy * sx * cz,
			cx * cz,
			sy * sz + cy * sx * cz,
			sy * cx,
			-sx,
			cy * cx,
		];
		const f = this.frame as number[];
		const out: number[] = [];
		for (let column = 0; column < 3; column++) {
			const [a, b, c] = local.slice(column * 3) as [number, number, number];
			for (let axis = 0; axis < 3; axis++) {
				out.push(
					(f[axis] as number) * a +
						(f[3 + axis] as number) * b +
						(f[6 + axis] as number) * c,
				);
			}
		}
		for (let axis = 0; axis < 3; axis++) {
			out.push(
				(f[axis] as number) * x +
					(f[3 + axis] as number) * y +
					(f[6 + axis] as number) * z +
					(f[9 + axis] as number),
			);
		}
		return out;
	}

	private vertex(
		point: Vec3,
		normal: Vec3,
		u: number,
		v: number,
		surface: Surface,
		shade: number,
	): number {
		const f = this.frame as number[];
		const [x, y, z] = point;
		const [nx, ny, nz] = normal;
		for (let axis = 0; axis < 3; axis++) {
			this.positions.push(
				(f[axis] as number) * x +
					(f[3 + axis] as number) * y +
					(f[6 + axis] as number) * z +
					(f[9 + axis] as number),
			);
			this.normals.push(
				(f[axis] as number) * nx +
					(f[3 + axis] as number) * ny +
					(f[6 + axis] as number) * nz,
			);
		}
		const height = this.positions[this.positions.length - 2] as number;
		const foot =
			this.foot && height < FOOT_HEIGHT && Math.abs(ny) < 0.5 ? FOOT_SHADE : 1;
		const [r, g, b] = surface.color ?? WHITE;
		const s = shade * foot;
		this.colors.push(r * s, g * s, b * s, 1);
		const meters = LAYER_METERS[surface.layer];
		this.details.push(
			u / meters + this.shift,
			v / meters,
			layerIndex(surface.layer),
			surface.house ? 1 : 0,
		);
		return this.positions.length / 3 - 1;
	}

	/** Flat convex polygon, counter-clockwise from outside. `uv` in metres. */
	polygon(
		points: readonly Vec3[],
		surface: Surface,
		uv: readonly (readonly [number, number])[],
		shades?: readonly number[],
	): this {
		const [a, b, c] = points as [Vec3, Vec3, Vec3];
		const normal = unit(cross(minus(b, a), minus(c, a)));
		const first = points.map((point, i) => {
			const [u, v] = uv[i] as readonly [number, number];
			return this.vertex(point, normal, u, v, surface, shades?.[i] ?? 1);
		});
		for (let i = 1; i < first.length - 1; i++) {
			this.indices.push(
				first[0] as number,
				first[i] as number,
				first[i + 1] as number,
			);
		}
		return this;
	}

	/** Flat piece of foliage, lit as part of a round crown: all corners share `normal`. */
	card(
		points: readonly Vec3[],
		normal: Vec3,
		surface: Surface,
		shade: number,
		/** In metres. Default: seen from the side. */
		uv?: readonly (readonly [number, number])[],
	): this {
		const direction = unit(normal);
		const first = points.map((point, i) => {
			const [u, v] = uv?.[i] ?? [point[0] + point[2], point[1]];
			return this.vertex(point, direction, u, v, surface, shade);
		});
		for (let i = 1; i < first.length - 1; i++) {
			this.indices.push(
				first[0] as number,
				first[i] as number,
				first[i + 1] as number,
			);
		}
		return this;
	}

	box(
		center: Vec3,
		size: Vec3,
		surface: Surface,
		options: BoxOptions = {},
	): this {
		const { turn = [0, 0, 0], open = false, taper = 1 } = options;
		this.shift = (this.shift + 0.37) % 1;
		const before = this.frame;
		this.frame = this.turned(center, turn);
		// Grain and boards run along the longer side of a face.
		const grained = surface.layer === "oak" || surface.layer === "planks";
		for (const [index, { corners, side, up }] of FACES.entries()) {
			if (open && index === 3) continue;
			const swap = grained && size[side] > size[up];
			const points = corners.map((corner): Vec3 => {
				const k = corner[1] > 0 ? taper : 1;
				return [
					(corner[0] * size[0] * k) / 2,
					(corner[1] * size[1]) / 2,
					(corner[2] * size[2] * k) / 2,
				];
			});
			this.polygon(
				points,
				surface,
				corners.map((corner) => {
					const u = ((corner[side] + 1) * size[side]) / 2;
					const v = ((corner[up] + 1) * size[up]) / 2;
					return swap ? [v, u] : [u, v];
				}),
			);
		}
		this.frame = before;
		return this;
	}

	/** Upright round body between two heights. Radius 0 at the top makes a cone. */
	round(
		center: Vec3,
		height: number,
		radius: number,
		topRadius: number,
		segments: number,
		surface: Surface,
		cap: Surface | null = surface,
	): this {
		this.shift = (this.shift + 0.37) % 1;
		const [x, y, z] = center;
		const slope = (radius - topRadius) / height;
		const flat = 1 / Math.hypot(1, slope);
		const slant = Math.hypot(height, radius - topRadius);
		const around = 2 * Math.PI * Math.max(radius, topRadius);
		const ring: number[] = [];
		for (let i = 0; i <= segments; i++) {
			const angle = (2 * Math.PI * i) / segments;
			const [s, c] = [Math.sin(angle), Math.cos(angle)];
			const normal: Vec3 = [s * flat, slope * flat, c * flat];
			const u = (around * i) / segments;
			ring.push(
				this.vertex(
					[x + s * radius, y, z + c * radius],
					normal,
					u,
					0,
					surface,
					1,
				),
				this.vertex(
					[x + s * topRadius, y + height, z + c * topRadius],
					normal,
					u,
					slant,
					surface,
					1,
				),
			);
		}
		for (let i = 0; i < segments; i++) {
			const [a, b, c, d] = ring.slice(i * 2) as [
				number,
				number,
				number,
				number,
			];
			this.indices.push(a, c, b);
			if (topRadius > 0) this.indices.push(b, c, d);
		}
		if (cap && topRadius > 0) {
			const points = Array.from({ length: segments }, (_, i): Vec3 => {
				const angle = (2 * Math.PI * i) / segments;
				return [
					x + Math.sin(angle) * topRadius,
					y + height,
					z + Math.cos(angle) * topRadius,
				];
			});
			this.polygon(
				points,
				cap,
				points.map(([px, , pz]) => [px, pz]),
			);
		}
		return this;
	}

	/** Upright body of elliptical rings from bottom to top, closed at both ends. */
	lathe(rings: readonly LatheRing[], segments: number): this {
		const first = rings[0] as LatheRing;
		const last = rings[rings.length - 1] as LatheRing;
		const bottom = this.vertex(
			[first.x, first.y - first.rx * 0.2, first.z],
			[0, -1, 0],
			0,
			0,
			first.surface,
			1,
		);
		const start = bottom + 1;
		for (const [j, ring] of rings.entries()) {
			const below = rings[j - 1] ?? ring;
			const above = rings[j + 1] ?? ring;
			const rise = above.y - below.y || 1;
			const slope = (below.rx - above.rx) / rise;
			for (let i = 0; i < segments; i++) {
				const angle = (2 * Math.PI * i) / segments;
				const [s, c] = [Math.sin(angle), Math.cos(angle)];
				const front = ring.front && c > 0.55 ? ring.front : ring.surface;
				this.vertex(
					[ring.x + s * ring.rx, ring.y, ring.z + c * ring.rz],
					unit([s / ring.rx, slope / ring.rx, c / ring.rz]),
					angle * ring.rx,
					ring.y,
					front,
					1,
				);
			}
		}
		const top = this.vertex(
			[last.x, last.y + last.rx * 0.45, last.z],
			[0, 1, 0],
			0,
			last.y,
			last.surface,
			1,
		);
		const at = (j: number, i: number): number =>
			start + j * segments + (i % segments);
		for (let i = 0; i < segments; i++) {
			this.indices.push(bottom, at(0, i + 1), at(0, i));
			for (let j = 0; j < rings.length - 1; j++) {
				this.indices.push(at(j, i), at(j, i + 1), at(j + 1, i));
				this.indices.push(at(j + 1, i), at(j, i + 1), at(j + 1, i + 1));
			}
			const j = rings.length - 1;
			this.indices.push(top, at(j, i), at(j, i + 1));
		}
		return this;
	}

	/** Body of rings along any way beside the middle plane, closed at both ends. */
	loft(rings: readonly LoftRing[], segments: number): this {
		const place = (ring: LoftRing, i: number): Vec3 => {
			const angle = (2 * Math.PI * i) / segments;
			const [s, c] = [Math.sin(angle), Math.cos(angle)];
			const high = c * (c > 0 ? ring.top : ring.low);
			const [uy, uz] = unit([0, ...ring.up]).slice(1) as [number, number];
			const [x, y, z] = ring.at;
			return [x + s * ring.rx, y + uy * high, z + uz * high];
		};
		const first = rings[0] as LoftRing;
		const last = rings[rings.length - 1] as LoftRing;
		const way = minus(last.at, first.at);
		const [uy, uz] = first.up;
		// Whether the rings turn to the right on their way.
		const isRight = way[2] * uy - way[1] * uz > 0;
		const start = this.vertexCount;
		let along = 0;
		for (const [j, ring] of rings.entries()) {
			const before = rings[j - 1] ?? ring;
			const after = rings[j + 1] ?? ring;
			along += Math.hypot(...minus(ring.at, before.at));
			for (let i = 0; i < segments; i++) {
				const around = minus(place(ring, i + 1), place(ring, i - 1));
				const on = minus(place(after, i), place(before, i));
				const normal = unit(isRight ? cross(on, around) : cross(around, on));
				const isBack = Math.cos((2 * Math.PI * i) / segments) > 0.6;
				this.vertex(
					place(ring, i),
					normal,
					((2 * Math.PI * i) / segments) * ring.rx,
					along,
					(isBack && ring.back) || ring.surface,
					1,
				);
			}
		}
		const push = (a: number, b: number, c: number) =>
			isRight ? this.indices.push(a, c, b) : this.indices.push(a, b, c);
		const at = (j: number, i: number) => start + j * segments + (i % segments);
		for (let j = 0; j < rings.length - 1; j++) {
			for (let i = 0; i < segments; i++) {
				push(at(j, i), at(j, i + 1), at(j + 1, i));
				push(at(j + 1, i), at(j, i + 1), at(j + 1, i + 1));
			}
		}
		for (let i = 1; i < segments - 1; i++) {
			const j = rings.length - 1;
			push(at(0, 0), at(0, i + 1), at(0, i));
			push(at(j, 0), at(j, i), at(j, i + 1));
		}
		return this;
	}

	get vertexCount(): number {
		return this.positions.length / 3;
	}

	/** Round bar between two points. */
	bar(
		from: Vec3,
		to: Vec3,
		radius: number,
		segments: number,
		surface: Surface,
		/** End of the bar, if it looks different. */
		cap: Surface = surface,
	): this {
		const axis = minus(to, from);
		const length = Math.hypot(...axis);
		const [dx, dy, dz] = unit(axis);
		const before = this.frame;
		// Turns the upright body into the direction of the bar.
		this.frame = this.turned(from, [
			Math.acos(Math.max(-1, Math.min(1, dy))),
			Math.atan2(dx, dz),
			0,
		]);
		this.round([0, 0, 0], length, radius, radius, segments, surface, cap);
		this.frame = before;
		return this;
	}

	/** Copies what was built into typed arrays. */
	build(): ModelMesh {
		return {
			positions: Float32Array.from(this.positions),
			normals: Float32Array.from(this.normals),
			colors: Float32Array.from(this.colors),
			details: Float32Array.from(this.details),
			indices: Uint16Array.from(this.indices),
		};
	}
}

export function minus(a: Vec3, b: Vec3): Vec3 {
	return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function cross(a: Vec3, b: Vec3): Vec3 {
	return [
		a[1] * b[2] - a[2] * b[1],
		a[2] * b[0] - a[0] * b[2],
		a[0] * b[1] - a[1] * b[0],
	];
}

export function unit(a: Vec3): Vec3 {
	const length = Math.hypot(...a) || 1;
	return [a[0] / length, a[1] / length, a[2] / length];
}
