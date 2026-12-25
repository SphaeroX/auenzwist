/** One model drawn many times with a single call. */

import { Buffer, VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { Material } from "@babylonjs/core/Materials/material";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import "@babylonjs/core/Meshes/thinInstanceMesh";
import type { Scene } from "@babylonjs/core/scene";
import { InstanceList } from "./instance-list";
import type { ModelMesh } from "./model-builder";

export function createMesh(
	name: string,
	source: ModelMesh,
	material: Material,
	scene: Scene,
): Mesh {
	const mesh = new Mesh(name, scene);
	// The view decides itself what is in the picture.
	mesh.doNotSyncBoundingInfo = true;
	mesh.alwaysSelectAsActiveMesh = true;
	mesh.isPickable = false;
	// One shared buffer: WebGPU allows only eight per draw call.
	const parts = [
		[VertexBuffer.PositionKind, source.positions, 3],
		[VertexBuffer.NormalKind, source.normals, 3],
		[VertexBuffer.ColorKind, source.colors, 4],
		["detail", source.details, 4],
	] as const;
	const stride = 14;
	const data = new Float32Array((source.positions.length / 3) * stride);
	let offset = 0;
	for (const [, values, size] of parts) {
		for (let i = 0; i < values.length; i++) {
			const vertex = Math.floor(i / size);
			data[vertex * stride + offset + (i % size)] = values[i] as number;
		}
		offset += size;
	}
	const buffer = new Buffer(scene.getEngine(), data, false, stride);
	offset = 0;
	for (const [kind, , size] of parts) {
		mesh.setVerticesBuffer(buffer.createVertexBuffer(kind, offset, size));
		offset += size;
	}
	mesh.setIndices(source.indices);
	mesh.material = material;
	mesh.freezeWorldMatrix();
	return mesh;
}

export class Batch<Kind extends string> {
	readonly list: InstanceList<Kind | "matrix">;
	private readonly kinds: readonly (Kind | "matrix")[];

	constructor(
		readonly mesh: Mesh,
		strides: Record<Kind, number>,
		capacity: number,
	) {
		const all = { matrix: 16, ...strides } as Record<Kind | "matrix", number>;
		this.list = new InstanceList(all, capacity);
		this.kinds = Object.keys(all) as (Kind | "matrix")[];
		this.attach();
		mesh.setEnabled(false);
	}

	private attach(): void {
		for (const kind of this.kinds) {
			this.mesh.thinInstanceSetBuffer(
				kind,
				this.list.data[kind],
				this.list.strides[kind],
				false,
			);
		}
		this.list.grown = false;
	}

	castShadows(shadows: ShadowGenerator): this {
		shadows.addShadowCaster(this.mesh, false);
		return this;
	}

	/** Sends the list to the GPU, if it changed. */
	upload(): void {
		const { list, mesh } = this;
		// Without instances Babylon would draw the plain mesh.
		mesh.setEnabled(list.count > 0);
		if (list.count === 0) return;
		const changed = list.takeChange();
		if (list.grown) {
			this.attach();
		} else if (changed) {
			for (const kind of this.kinds) {
				mesh.thinInstancePartialBufferUpdate(
					kind,
					list.data[kind].subarray(0, list.count * list.strides[kind]),
					0,
				);
			}
		}
		mesh.thinInstanceCount = list.count;
	}
}
