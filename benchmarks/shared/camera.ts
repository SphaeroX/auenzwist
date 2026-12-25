/** Camera path and view test: research document, section 6.1. */

const DEGREE = Math.PI / 180;

export interface CameraSettings {
	/** Height above y = 0 in metres. */
	height: number;
	/** Camera foot on the z axis. */
	footZ: number;
	/** Downward tilt and vertical field of view in degrees. */
	pitch: number;
	fovY: number;
	near: number;
	far: number;
	/** Pan amplitude in degrees and period in images. */
	panDegrees: number;
	panImages: number;
}

export const CAMERA: CameraSettings = {
	height: 14,
	footZ: 100,
	pitch: 26,
	fovY: 45,
	near: 1,
	far: 400,
	panDegrees: 4,
	panImages: 600,
};

/** Current pose. All arrays are reused between images. */
export interface CameraState {
	readonly settings: CameraSettings;
	readonly aspect: number;
	/** Vertical field of view in radians. */
	readonly fovY: number;
	readonly near: number;
	readonly far: number;
	readonly position: Float64Array;
	/** Orthonormal basis, the camera looks along `forward`. */
	readonly right: Float64Array;
	readonly up: Float64Array;
	readonly forward: Float64Array;
	/** Column-major, camera to world, looking along local -z. */
	readonly worldMatrix: Float32Array<ArrayBuffer>;
	/** Column-major, world to camera (right-handed). */
	readonly viewMatrix: Float32Array<ArrayBuffer>;
	/** Slopes of the side planes and length factors of their normals. */
	readonly tanX: number;
	readonly tanY: number;
	readonly reachX: number;
	readonly reachY: number;
}

export function createCamera(
	aspect: number,
	settings: CameraSettings = CAMERA,
): CameraState {
	const fovY = settings.fovY * DEGREE;
	const tanY = Math.tan(fovY / 2);
	const tanX = tanY * aspect;
	const camera: CameraState = {
		settings,
		aspect,
		fovY,
		near: settings.near,
		far: settings.far,
		position: Float64Array.of(0, settings.height, settings.footZ),
		right: new Float64Array(3),
		up: new Float64Array(3),
		forward: new Float64Array(3),
		worldMatrix: new Float32Array(16),
		viewMatrix: new Float32Array(16),
		tanX,
		tanY,
		reachX: Math.hypot(1, tanX),
		reachY: Math.hypot(1, tanY),
	};
	updateCamera(camera, 0);
	return camera;
}

/** Moves the camera to an image of the pan. Does not allocate. */
export function updateCamera(camera: CameraState, image: number): void {
	const { settings, position, right, up, forward } = camera;
	const yaw =
		settings.panDegrees *
		DEGREE *
		Math.sin((2 * Math.PI * image) / settings.panImages);
	const sinYaw = Math.sin(yaw);
	const cosYaw = Math.cos(yaw);
	const sinPitch = Math.sin(settings.pitch * DEGREE);
	const cosPitch = Math.cos(settings.pitch * DEGREE);
	right[0] = cosYaw;
	right[1] = 0;
	right[2] = -sinYaw;
	up[0] = -sinYaw * sinPitch;
	up[1] = cosPitch;
	up[2] = -cosYaw * sinPitch;
	forward[0] = -sinYaw * cosPitch;
	forward[1] = -sinPitch;
	forward[2] = -cosYaw * cosPitch;

	const { worldMatrix, viewMatrix } = camera;
	let shiftX = 0;
	let shiftY = 0;
	let shiftZ = 0;
	for (let axis = 0; axis < 3; axis++) {
		const r = right[axis] as number;
		const u = up[axis] as number;
		const f = forward[axis] as number;
		const p = position[axis] as number;
		worldMatrix[axis] = r;
		worldMatrix[4 + axis] = u;
		worldMatrix[8 + axis] = -f;
		worldMatrix[12 + axis] = p;
		viewMatrix[axis * 4] = r;
		viewMatrix[axis * 4 + 1] = u;
		viewMatrix[axis * 4 + 2] = -f;
		shiftX -= r * p;
		shiftY -= u * p;
		shiftZ += f * p;
	}
	worldMatrix[15] = 1;
	viewMatrix[12] = shiftX;
	viewMatrix[13] = shiftY;
	viewMatrix[14] = shiftZ;
	viewMatrix[15] = 1;
}

/** True unless the sphere lies completely outside one of the six planes. Does not allocate. */
export function sphereInView(
	camera: CameraState,
	x: number,
	y: number,
	z: number,
	radius: number,
): boolean {
	const { position, right, up, forward } = camera;
	const dx = x - (position[0] as number);
	const dy = y - (position[1] as number);
	const dz = z - (position[2] as number);
	const depth =
		dx * (forward[0] as number) +
		dy * (forward[1] as number) +
		dz * (forward[2] as number);
	if (depth < camera.near - radius || depth > camera.far + radius) return false;
	const across =
		dx * (right[0] as number) +
		dy * (right[1] as number) +
		dz * (right[2] as number);
	if (Math.abs(across) > depth * camera.tanX + radius * camera.reachX) {
		return false;
	}
	const upwards =
		dx * (up[0] as number) + dy * (up[1] as number) + dz * (up[2] as number);
	return Math.abs(upwards) <= depth * camera.tanY + radius * camera.reachY;
}
