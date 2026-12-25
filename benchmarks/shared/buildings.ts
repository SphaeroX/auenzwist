/**
 * 300 medieval buildings of 6 types, each built from 50 boxes: research document,
 * section 6.1.
 */

import { type ColorSpace, convertColor } from "./color";
import { type StaticMesh, writeInstanceMatrix } from "./mesh";
import {
	createRandom,
	SCENE_SEED,
	SEED_OFFSET,
	shuffleInPlace,
} from "./random";
import type { Vec3 } from "./skeleton";
import { terrainHeight } from "./terrain";

export const BUILDINGS = {
	count: 300,
	boxesPerType: 50,
	gridStep: 12,
	gridExtent: 120,
	cameraClearance: 14,
	wedgeDistance: 104,
	wedgeDegrees: 40,
	cameraFootZ: 100,
} as const;

const RUBBLE = "#9d9380";
const RUBBLE_LIGHT = "#bdb094";
const PLASTER = "#e6dcc4";
const PLASTER_DARK = "#cdbf9f";
const OAK = "#80603f";
const OAK_DARK = "#4f3722";
const SHINGLE = "#8d7f6d";
const SHINGLE_DARK = "#5f5245";
const THATCH = "#ab9364";
const THATCH_DARK = "#6a583b";

/** Depth of the walls below the ground, so that slopes leave no gap. */
const FOUNDATION = 1;

interface Box {
	center: Vec3;
	size: Vec3;
	color: string;
	/** Turn around the z axis in radians, for roof slabs. */
	roll?: number;
}

interface HouseShape {
	/** Width across the ridge, length along it (z), in metres. */
	width: number;
	length: number;
	wall: number;
	roof: number;
	wallColor: string;
	plinthColor: string;
	roofColors: readonly [string, string];
	/** Rows of shingles or thatch per side. */
	courses: number;
	chimney?: boolean;
	centerZ?: number;
}

function house(shape: HouseShape): Box[] {
	const { width, length, wall, roof, courses } = shape;
	const cz = shape.centerZ ?? 0;
	const boxes: Box[] = [
		{
			center: [0, (0.5 - FOUNDATION) / 2, cz],
			size: [width + 0.3, 0.5 + FOUNDATION, length + 0.3],
			color: shape.plinthColor,
		},
		{
			center: [0, wall / 2 + 0.25, cz],
			size: [width, wall - 0.5, length],
			color: shape.wallColor,
		},
	];
	const beam = (center: Vec3, size: Vec3): void => {
		boxes.push({ center, size, color: OAK_DARK });
	};
	for (const side of [-1, 1]) {
		for (const end of [-1, 1]) {
			beam(
				[(side * width) / 2, wall / 2 + 0.25, cz + (end * length) / 2],
				[0.26, wall - 0.5, 0.26],
			);
		}
		beam([(side * width) / 2, wall / 2, cz], [0.18, wall - 0.5, 0.2]);
		beam([(side * width) / 2, wall, cz], [0.24, 0.24, length + 0.1]);
		beam([0, wall, cz + (side * length) / 2], [width + 0.1, 0.24, 0.24]);
	}
	// The gable is closed by steps that stay below the roof.
	for (let step = 0; step < 4; step++) {
		boxes.push({
			center: [0, wall + (roof * (step + 0.5)) / 5, cz],
			size: [width * (1 - (step + 1) / 5), roof / 5, length - 0.05],
			color: shape.wallColor,
		});
	}
	// Overlapping courses on both slopes, from the eaves to the ridge.
	const halfSpan = width / 2 + 0.45;
	const drop = (roof * halfSpan) / (width / 2);
	const pitch = Math.atan2(drop, halfSpan);
	const slope = Math.hypot(drop, halfSpan) / courses;
	for (const side of [-1, 1]) {
		for (let course = 0; course < courses; course++) {
			const t = (course + 0.5) / courses;
			boxes.push({
				center: [
					side * halfSpan * (1 - t),
					wall + roof - drop + drop * t + 0.12,
					cz,
				],
				size: [slope * 1.12, 0.16, length + 0.7],
				color: shape.roofColors[course % 2 === 0 ? 0 : 1],
				roll: -side * pitch - side * -0.05,
			});
		}
	}
	boxes.push({
		center: [0, wall + roof + 0.16, cz],
		size: [0.36, 0.2, length + 0.8],
		color: shape.roofColors[1],
	});
	// Door in the gable wall with frame, one shutter per long side.
	const front = cz + length / 2;
	boxes.push(
		{ center: [0, 1.25, front + 0.03], size: [1.1, 2, 0.12], color: OAK },
		{ center: [0, 2.32, front + 0.05], size: [1.5, 0.2, 0.2], color: OAK_DARK },
	);
	for (const side of [-1, 1]) {
		boxes.push({
			center: [side * (width / 2 + 0.03), wall * 0.6, cz + length / 4],
			size: [0.1, 0.8, 0.7],
			color: OAK,
		});
	}
	if (shape.chimney) {
		boxes.push({
			center: [width / 5, wall + roof * 0.75, cz - length / 4],
			size: [0.7, roof * 1.2, 0.7],
			color: RUBBLE,
		});
	}
	return boxes;
}

interface TowerShape {
	width: number;
	height: number;
	centerZ?: number;
}

function tower({ width, height, centerZ: cz = 0 }: TowerShape): Box[] {
	const boxes: Box[] = [
		{
			center: [0, (1 - FOUNDATION) / 2, cz],
			size: [width + 0.5, 1 + FOUNDATION, width + 0.5],
			color: RUBBLE,
		},
		{
			center: [0, height / 2 + 0.5, cz],
			size: [width, height - 1, width],
			color: RUBBLE_LIGHT,
		},
		{
			center: [0, height + 0.15, cz],
			size: [width + 0.6, 0.5, width + 0.6],
			color: RUBBLE,
		},
	];
	const edge = width / 2 + 0.1;
	for (const x of [-1, 0, 1]) {
		for (const z of [-1, 0, 1]) {
			if (x === 0 && z === 0) continue;
			boxes.push({
				center: [x * edge, height + 0.85, cz + z * edge],
				size: [width / 4, 0.9, width / 4],
				color: RUBBLE_LIGHT,
			});
		}
	}
	for (const [x, z] of [
		[0, 1],
		[0, -1],
		[1, 0],
		[-1, 0],
	] as const) {
		boxes.push({
			center: [(x * width) / 2, height * 0.7, cz + (z * width) / 2],
			size: [x === 0 ? 0.25 : 0.1, 1.2, z === 0 ? 0.25 : 0.1],
			color: OAK_DARK,
		});
	}
	return boxes;
}

/** Corner stones, alternating in length. */
function quoins(width: number, height: number, rows: number): Box[] {
	const boxes: Box[] = [];
	for (let row = 0; row < rows; row++) {
		const long = row % 2 === 0;
		for (const x of [-1, 1]) {
			for (const z of [-1, 1]) {
				boxes.push({
					center: [
						(x * width) / 2,
						1.4 + ((height - 2) * row) / rows,
						(z * width) / 2,
					],
					size: [long ? 0.9 : 0.5, 0.5, long ? 0.5 : 0.9],
					color: RUBBLE,
				});
			}
		}
	}
	return boxes;
}

/** Fills a type up to its box count with a wattle fence in front of the building. */
function withFence(boxes: Box[], z: number): Box[] {
	const missing = BUILDINGS.boxesPerType - boxes.length;
	if (missing < 3)
		throw new Error(`No room for a fence: ${missing} boxes left`);
	const posts = missing - 2;
	// The fence stands left and right of a path to the door.
	const left = Math.ceil(posts / 2);
	for (let post = 0; post < posts; post++) {
		const side = post < left ? -1 : 1;
		const [index, count] =
			side < 0 ? [post, left] : [post - left, posts - left];
		boxes.push({
			center: [side * (1.2 + (3.4 * index) / Math.max(1, count - 1)), 0.2, z],
			size: [0.14, 1.8, 0.14],
			color: OAK,
		});
	}
	for (const side of [-1, 1]) {
		boxes.push({
			center: [side * 2.9, 0.6, z],
			size: [3.6, 0.5, 0.07],
			color: THATCH_DARK,
		});
	}
	return boxes;
}

export const BUILDING_TYPES: readonly {
	name: string;
	boxes: readonly Box[];
}[] = [
	{
		name: "cottage",
		boxes: withFence(
			house({
				width: 5,
				length: 6.5,
				wall: 2.6,
				roof: 3,
				wallColor: PLASTER_DARK,
				plinthColor: RUBBLE,
				roofColors: [THATCH, THATCH_DARK],
				courses: 5,
			}),
			5.2,
		),
	},
	{
		name: "townhouse",
		boxes: withFence(
			house({
				width: 5.6,
				length: 7.5,
				wall: 5.2,
				roof: 3.6,
				wallColor: PLASTER,
				plinthColor: RUBBLE_LIGHT,
				roofColors: [SHINGLE, SHINGLE_DARK],
				courses: 7,
				chimney: true,
			}),
			5.4,
		),
	},
	{
		name: "barn",
		boxes: withFence(
			house({
				width: 7,
				length: 9,
				wall: 3.2,
				roof: 4.2,
				wallColor: OAK,
				plinthColor: RUBBLE,
				roofColors: [THATCH_DARK, THATCH],
				courses: 8,
			}),
			5.6,
		),
	},
	{
		name: "smithy",
		boxes: withFence(
			house({
				width: 6.4,
				length: 6.4,
				wall: 3,
				roof: 2.6,
				wallColor: RUBBLE_LIGHT,
				plinthColor: RUBBLE,
				roofColors: [SHINGLE_DARK, SHINGLE],
				courses: 6,
				chimney: true,
			}),
			5,
		),
	},
	{
		name: "watchtower",
		boxes: withFence(
			[...tower({ width: 4.6, height: 11 }), ...quoins(4.6, 11, 6)],
			4.6,
		),
	},
	{
		name: "chapel",
		boxes: withFence(
			[
				...house({
					width: 4.8,
					length: 6.4,
					wall: 4,
					roof: 3,
					wallColor: PLASTER,
					plinthColor: RUBBLE,
					roofColors: [SHINGLE, SHINGLE_DARK],
					courses: 3,
					centerZ: 1.4,
				}),
				...tower({ width: 3, height: 9, centerZ: -3.2 }),
			],
			5.4,
		),
	},
];

/** Corner signs of the six box faces, counter-clockwise from outside. */
const FACES: readonly { normal: Vec3; corners: readonly Vec3[] }[] = (
	[0, 1, 2] as const
).flatMap((axis) =>
	([-1, 1] as const).map((sign) => {
		const corner = (a: number, b: number): Vec3 => {
			const point: [number, number, number] = [0, 0, 0];
			point[axis] = sign;
			point[(axis + 1) % 3] = a;
			point[(axis + 2) % 3] = b * sign;
			return point;
		};
		const normal: [number, number, number] = [0, 0, 0];
		normal[axis] = sign;
		return {
			normal,
			corners: [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)],
		};
	}),
);

function createBoxesMesh(boxes: readonly Box[], space: ColorSpace): StaticMesh {
	const positions = new Float32Array(boxes.length * 24 * 3);
	const normals = new Float32Array(boxes.length * 24 * 3);
	const colors = new Float32Array(boxes.length * 24 * 4);
	const indices = new Uint16Array(boxes.length * 36);
	let vertex = 0;
	let index = 0;
	for (const { center, size, color, roll = 0 } of boxes) {
		const c = Math.cos(roll);
		const s = Math.sin(roll);
		const turn = ([x, y, z]: Vec3): Vec3 => [c * x - s * y, s * x + c * y, z];
		const rgba = [...convertColor(color, space), 1];
		for (const { normal, corners } of FACES) {
			for (const [i, corner] of corners.entries()) {
				const [x, y, z] = turn([
					(corner[0] * size[0]) / 2,
					(corner[1] * size[1]) / 2,
					(corner[2] * size[2]) / 2,
				]);
				positions.set(
					[center[0] + x, center[1] + y, center[2] + z],
					(vertex + i) * 3,
				);
				normals.set(turn(normal), (vertex + i) * 3);
				colors.set(rgba, (vertex + i) * 4);
			}
			indices.set(
				[vertex, vertex + 1, vertex + 2, vertex, vertex + 2, vertex + 3],
				index,
			);
			vertex += 4;
			index += 6;
		}
	}
	return { positions, normals, colors, indices };
}

function boundingSphere(positions: Float32Array): {
	boundingCenter: Vec3;
	boundingRadius: number;
} {
	const low = [Infinity, Infinity, Infinity];
	const high = [-Infinity, -Infinity, -Infinity];
	for (let i = 0; i < positions.length; i++) {
		const value = positions[i] as number;
		low[i % 3] = Math.min(low[i % 3] as number, value);
		high[i % 3] = Math.max(high[i % 3] as number, value);
	}
	const middle = (axis: number): number =>
		((low[axis] as number) + (high[axis] as number)) / 2;
	const center: Vec3 = [middle(0), middle(1), middle(2)];
	let radius = 0;
	for (let i = 0; i < positions.length; i += 3) {
		radius = Math.max(
			radius,
			Math.hypot(
				(positions[i] as number) - center[0],
				(positions[i + 1] as number) - center[1],
				(positions[i + 2] as number) - center[2],
			),
		);
	}
	return { boundingCenter: center, boundingRadius: radius };
}

export interface BuildingSite {
	x: number;
	z: number;
}

/** Grid sites outside the camera clearance and the wedge with the figures. */
export function freeBuildingSites(): BuildingSite[] {
	const { gridStep, gridExtent, cameraFootZ } = BUILDINGS;
	const sites: BuildingSite[] = [];
	for (let z = -gridExtent; z <= gridExtent; z += gridStep) {
		for (let x = -gridExtent; x <= gridExtent; x += gridStep) {
			const distance = Math.hypot(x, z - cameraFootZ);
			const degrees =
				(Math.atan2(Math.abs(x), cameraFootZ - z) * 180) / Math.PI;
			const inWedge =
				distance <= BUILDINGS.wedgeDistance && degrees < BUILDINGS.wedgeDegrees;
			if (distance >= BUILDINGS.cameraClearance && !inWedge) {
				sites.push({ x, z });
			}
		}
	}
	return sites;
}

export interface BuildingType {
	name: string;
	mesh: StaticMesh;
	count: number;
	/** Column-major world matrices, 16 floats per building. They never change. */
	matrices: Float32Array<ArrayBuffer>;
	/** Sphere around the mesh in local space, for engine-side culling. */
	boundingCenter: Vec3;
	boundingRadius: number;
}

export function createBuildings(space: ColorSpace): BuildingType[] {
	const random = createRandom(SCENE_SEED + SEED_OFFSET.building);
	const sites = shuffleInPlace(freeBuildingSites(), random).slice(
		0,
		BUILDINGS.count,
	);
	const typeCount = BUILDING_TYPES.length;
	return BUILDING_TYPES.map(({ name, boxes }, type) => {
		const own = sites.filter((_, i) => i % typeCount === type);
		const matrices = new Float32Array(own.length * 16);
		for (const [i, { x, z }] of own.entries()) {
			const [sin, cos] = [
				[0, 1],
				[1, 0],
				[0, -1],
				[-1, 0],
			][i % 4] as [number, number];
			writeInstanceMatrix(
				matrices,
				i * 16,
				sin,
				cos,
				x,
				terrainHeight(x, z),
				z,
			);
		}
		const mesh = createBoxesMesh(boxes, space);
		return {
			name,
			mesh,
			count: own.length,
			matrices,
			...boundingSphere(mesh.positions),
		};
	});
}
