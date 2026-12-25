/** Calculated GPU memory. Definitions: research document, sections 2 and 8.2. */

export interface MemoryEntry {
	/** What the memory is for, for example "shadow depth". */
	name: string;
	kind: "buffer" | "texture";
	bytes: number;
}

/** 4x4 matrices, plus the identity matrix Babylon.js stores behind the bones. */
export function boneMatrixTextureBytes(
	bones: number,
	frames: number,
	bytesPerComponent: number,
): number {
	return (bones + 1) * frames * 16 * bytesPerComponent;
}

/** Quaternion plus translation, padded to 8 components per bone. */
export function boneQuaternionTextureBytes(
	bones: number,
	frames: number,
	bytesPerComponent: number,
): number {
	return bones * frames * 8 * bytesPerComponent;
}

export function vertexTextureBytes(
	vertices: number,
	frames: number,
	bytesPerVertex: number,
): number {
	return vertices * frames * bytesPerVertex;
}

export function textureBytes(
	width: number,
	height: number,
	bytesPerTexel: number,
	samples = 1,
): number {
	return width * height * bytesPerTexel * samples;
}

export function sumMemory(entries: readonly MemoryEntry[]): number {
	return entries.reduce((sum, entry) => sum + entry.bytes, 0);
}
