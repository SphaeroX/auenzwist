/**
 * Work per image that both engines share: camera, sway, culling, level selection and
 * instance data. `update` depends on the image number only and does not allocate.
 */

import { type CameraState, sphereInView, updateCamera } from "./camera";
import type { ColorSpace } from "./color";
import { FIGURE_BOUNDS, FIGURE_LEVELS } from "./figure-mesh";
import { writeInstanceMatrix } from "./mesh";
import {
	HOUSE_COUNT,
	houseTint,
	type Placement,
	SWAY_METERS,
} from "./placement";
import { ANIMATION, writeAnimationSettings } from "./skeleton";

/** Instances of one figure level. Only the first `count` entries are valid. */
export interface LevelInstances {
	/** Fixed size of the arrays in figures. 0 means the level is never drawn. */
	readonly capacity: number;
	count: number;
	/** Column-major world matrices, 16 floats per figure. */
	readonly matrices: Float32Array<ArrayBuffer>;
	/** First row, last row, frame + 0.5, speed 0. See `writeAnimationSettings`. */
	readonly animation: Float32Array<ArrayBuffer>;
	/** House tint, RGBA in the color space of the scene. Multiplies the vertex color. */
	readonly colors: Float32Array<ArrayBuffer>;
}

export interface FrameState {
	/** Image the data belongs to. */
	readonly image: number;
	readonly camera: CameraState;
	/** Near, mid, far. The arrays keep their identity and are rewritten in every image. */
	readonly levels: readonly LevelInstances[];
	/** Figures left after culling. */
	readonly visible: number;
	update(image: number): void;
}

export interface FrameStateOptions {
	placement: Placement;
	camera: CameraState;
	space: ColorSpace;
}

/**
 * Moves the `count` smallest keys to the front of `order[low..high]`. Equal keys are
 * ordered by index. In-place quickselect.
 */
function selectSmallest(
	order: Int32Array,
	keys: Float64Array,
	low: number,
	high: number,
	count: number,
): void {
	let left = low;
	let right = high;
	const target = low + count - 1;
	while (left < right) {
		const pivot = order[(left + right) >> 1] as number;
		const pivotKey = keys[pivot] as number;
		let i = left;
		let j = right;
		while (i <= j) {
			for (;;) {
				const index = order[i] as number;
				const key = keys[index] as number;
				if (key > pivotKey || (key === pivotKey && index >= pivot)) break;
				i++;
			}
			for (;;) {
				const index = order[j] as number;
				const key = keys[index] as number;
				if (key < pivotKey || (key === pivotKey && index <= pivot)) break;
				j--;
			}
			if (i <= j) {
				const moved = order[i] as number;
				order[i] = order[j] as number;
				order[j] = moved;
				i++;
				j--;
			}
		}
		if (target <= j) right = j;
		else if (target >= i) left = i;
		else return;
	}
}

export function createFrameState({
	placement,
	camera,
	space,
}: FrameStateOptions): FrameState {
	const total = placement.count;
	let remaining = total;
	const levels: LevelInstances[] = FIGURE_LEVELS.map(({ limit }) => {
		const capacity = Math.min(limit, remaining);
		remaining -= capacity;
		return {
			capacity,
			count: 0,
			matrices: new Float32Array(capacity * 16),
			animation: new Float32Array(capacity * 4),
			colors: new Float32Array(capacity * 4),
		};
	});
	const tints = new Float32Array(HOUSE_COUNT * 4);
	for (let house = 0; house < HOUSE_COUNT; house++) {
		tints.set([...houseTint(house, space), 1], house * 4);
	}

	const sinYaw = placement.yaw.map(Math.sin);
	const cosYaw = placement.yaw.map(Math.cos);
	const currentX = new Float64Array(total);
	const currentZ = new Float64Array(total);
	const distances = new Float64Array(total);
	/** Visible figures, partly ordered by distance. */
	const order = new Int32Array(total);
	const levelOf = new Uint8Array(total);
	const hidden = 255;

	const state = { image: 0, camera, levels, visible: 0, update };

	function update(image: number): void {
		updateCamera(camera, image);
		const cameraX = camera.position[0] as number;
		const cameraY = camera.position[1] as number;
		const cameraZ = camera.position[2] as number;
		const seconds = image / ANIMATION.imageFps;

		let visible = 0;
		for (let i = 0; i < total; i++) {
			const cycle =
				seconds + (placement.phase[i] as number) / ANIMATION.framesPerClip;
			const sway = SWAY_METERS * Math.sin(2 * Math.PI * cycle);
			const x = (placement.x[i] as number) - (sinYaw[i] as number) * sway;
			const y = placement.y[i] as number;
			const z = (placement.z[i] as number) - (cosYaw[i] as number) * sway;
			currentX[i] = x;
			currentZ[i] = z;
			const inView = sphereInView(
				camera,
				x,
				y + FIGURE_BOUNDS.centerY,
				z,
				FIGURE_BOUNDS.radius,
			);
			levelOf[i] = hidden;
			if (!inView) continue;
			const dx = x - cameraX;
			const dy = y - cameraY;
			const dz = z - cameraZ;
			distances[i] = dx * dx + dy * dy + dz * dz;
			order[visible++] = i;
		}

		// Split by rank: the nearest figures fill the first level, and so on.
		let start = 0;
		for (let l = 0; l < levels.length; l++) {
			const level = levels[l] as LevelInstances;
			const count = Math.min(level.capacity, visible - start);
			if (count > 0 && start + count < visible) {
				selectSmallest(order, distances, start, visible - 1, count);
			}
			for (let k = start; k < start + count; k++) {
				levelOf[order[k] as number] = l;
			}
			start += count;
			level.count = 0;
		}

		// Within a level the slots follow the figure index, so the order stays calm.
		for (let i = 0; i < total; i++) {
			const l = levelOf[i] as number;
			if (l === hidden) continue;
			const level = levels[l] as LevelInstances;
			const slot = level.count++;
			writeInstanceMatrix(
				level.matrices,
				slot * 16,
				sinYaw[i] as number,
				cosYaw[i] as number,
				currentX[i] as number,
				placement.y[i] as number,
				currentZ[i] as number,
			);
			writeAnimationSettings(
				level.animation,
				slot * 4,
				placement.clip[i] as number,
				placement.phase[i] as number,
				image,
			);
			const tint = (placement.house[i] as number) * 4;
			for (let c = 0; c < 4; c++) {
				level.colors[slot * 4 + c] = tints[tint + c] as number;
			}
		}
		state.image = image;
		state.visible = visible;
	}

	return state;
}
