/** Triangles are counter-clockwise seen from outside, in a right-handed space with y up. */
export interface StaticMesh {
	/** 3 floats per vertex, metres. */
	positions: Float32Array<ArrayBuffer>;
	/** 3 floats per vertex, unit length. */
	normals: Float32Array<ArrayBuffer>;
	/** RGBA, 4 floats per vertex in the color space of the scene. Alpha is always 1. */
	colors: Float32Array<ArrayBuffer>;
	indices: Uint16Array<ArrayBuffer>;
}

export interface SkinnedMesh extends StaticMesh {
	/** 4 floats per vertex: matrix index in the bone texture. */
	boneIndices: Float32Array<ArrayBuffer>;
	/** 4 floats per vertex, sum 1. Weights beyond `influences` are 0. */
	boneWeights: Float32Array<ArrayBuffer>;
	/** Influences the vertex shader has to evaluate. */
	influences: 1 | 2;
}

/** Column-major matrix: turn around y (given as sine and cosine), then translate. */
export function writeInstanceMatrix(
	target: Float32Array,
	offset: number,
	sinYaw: number,
	cosYaw: number,
	x: number,
	y: number,
	z: number,
): void {
	target[offset] = cosYaw;
	target[offset + 1] = 0;
	target[offset + 2] = -sinYaw;
	target[offset + 3] = 0;
	target[offset + 4] = 0;
	target[offset + 5] = 1;
	target[offset + 6] = 0;
	target[offset + 7] = 0;
	target[offset + 8] = sinYaw;
	target[offset + 9] = 0;
	target[offset + 10] = cosYaw;
	target[offset + 11] = 0;
	target[offset + 12] = x;
	target[offset + 13] = y;
	target[offset + 14] = z;
	target[offset + 15] = 1;
}

/** Area-weighted vertex normals. */
export function computeNormals(
	positions: Float32Array,
	indices: Uint16Array,
): Float32Array<ArrayBuffer> {
	const normals = new Float32Array(positions.length);
	for (let t = 0; t < indices.length; t += 3) {
		const a = (indices[t] as number) * 3;
		const b = (indices[t + 1] as number) * 3;
		const c = (indices[t + 2] as number) * 3;
		const edge = (from: number, to: number, axis: number): number =>
			(positions[to + axis] as number) - (positions[from + axis] as number);
		for (let axis = 0; axis < 3; axis++) {
			const j = (axis + 1) % 3;
			const k = (axis + 2) % 3;
			const value =
				edge(a, b, j) * edge(a, c, k) - edge(a, b, k) * edge(a, c, j);
			for (const vertex of [a, b, c]) {
				(normals[vertex + axis] as number) += value;
			}
		}
	}
	for (let i = 0; i < normals.length; i += 3) {
		const length = Math.hypot(
			normals[i] as number,
			normals[i + 1] as number,
			normals[i + 2] as number,
		);
		for (let axis = 0; axis < 3; axis++) {
			(normals[i + axis] as number) /= length;
		}
	}
	return normals;
}
