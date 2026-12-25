/** Uploads the shared scene data into three objects. Calculates nothing itself. */

import {
	BufferAttribute,
	BufferGeometry,
	Color,
	DataTexture,
	DynamicDrawUsage,
	FloatType,
	HemisphereLight,
	InstancedBufferAttribute,
	InstancedInterleavedBuffer,
	InterleavedBufferAttribute,
	Mesh,
	NearestFilter,
	NoColorSpace,
	type NodeMaterial,
	PerspectiveCamera,
	RGBAFormat,
	Scene,
	type Side,
	Sphere,
	Vector3,
} from "three/webgpu";
import type { BuildingType } from "../shared/buildings";
import type { LevelInstances } from "../shared/frame-state";
import type { SkinnedMesh, StaticMesh } from "../shared/mesh";
import type { BenchmarkParams } from "../shared/params";
import type { SceneData } from "../shared/scene-data";
import {
	ATTRIBUTE,
	createSurfaceMaterial,
	type SurfaceOptions,
} from "./materials";
import { createSun, type SunShadowNode } from "./sun-shadow";

export interface BenchmarkScene {
	scene: Scene;
	camera: PerspectiveCamera;
	shadowNode: SunShadowNode | null;
	/** Side the casters draw into the shadow map, one of three's side constants. */
	shadowSide: Side | null;
	/** Takes over camera and instances of `data.frame`. */
	update(): void;
	dispose(): void;
}

function createGeometry(mesh: StaticMesh | SkinnedMesh): BufferGeometry {
	const geometry = new BufferGeometry();
	geometry.setIndex(new BufferAttribute(mesh.indices, 1));
	geometry.setAttribute("position", new BufferAttribute(mesh.positions, 3));
	geometry.setAttribute("normal", new BufferAttribute(mesh.normals, 3));
	geometry.setAttribute("color", new BufferAttribute(mesh.colors, 4));
	if ("boneIndices" in mesh) {
		geometry.setAttribute(
			ATTRIBUTE.boneIndices,
			new BufferAttribute(mesh.boneIndices, 4),
		);
		geometry.setAttribute(
			ATTRIBUTE.boneWeights,
			new BufferAttribute(mesh.boneWeights, 4),
		);
	}
	return geometry;
}

/** One vertex buffer for the whole matrix, read as four columns. */
function addInstanceMatrices(
	geometry: BufferGeometry,
	matrices: Float32Array,
): InstancedInterleavedBuffer {
	const buffer = new InstancedInterleavedBuffer(matrices, 16);
	for (const [column, name] of ATTRIBUTE.matrix.entries()) {
		geometry.setAttribute(
			name,
			new InterleavedBufferAttribute(buffer, 4, column * 4),
		);
	}
	return buffer;
}

function createFigureLevel(
	name: string,
	skinned: SkinnedMesh,
	level: LevelInstances,
	material: NodeMaterial,
): { mesh: Mesh; update(): void } {
	const geometry = createGeometry(skinned);
	const matrices = addInstanceMatrices(geometry, level.matrices);
	const animation = new InstancedBufferAttribute(level.animation, 4);
	const tint = new InstancedBufferAttribute(level.colors, 4);
	geometry.setAttribute(ATTRIBUTE.animation, animation);
	geometry.setAttribute(ATTRIBUTE.tint, tint);
	const uploads = [
		{ buffer: matrices, size: 16 },
		{ buffer: animation, size: 4 },
		{ buffer: tint, size: 4 },
	];
	for (const { buffer } of uploads) buffer.setUsage(DynamicDrawUsage);

	const mesh = new Mesh(geometry, material);
	mesh.name = `figures ${name}`;
	mesh.frustumCulled = false;
	return {
		mesh,
		update() {
			mesh.count = level.count;
			for (const { buffer, size } of uploads) {
				buffer.clearUpdateRanges();
				buffer.addUpdateRange(0, level.count * size);
				buffer.needsUpdate = true;
			}
		},
	};
}

function createBuildingMeshes(
	type: BuildingType,
	mode: BenchmarkParams["buildings"],
	material: NodeMaterial,
): Mesh[] {
	const geometry = createGeometry(type.mesh);
	if (mode === "instanced") {
		addInstanceMatrices(geometry, type.matrices);
		const mesh = new Mesh(geometry, material);
		mesh.count = type.count;
		mesh.frustumCulled = false;
		return [mesh];
	}
	geometry.boundingSphere = new Sphere(
		new Vector3(...type.boundingCenter),
		type.boundingRadius,
	);
	return Array.from({ length: type.count }, (_, i) => {
		const mesh = new Mesh(geometry, material);
		mesh.matrix.fromArray(type.matrices, i * 16);
		return mesh;
	});
}

export function createBenchmarkScene(
	data: SceneData,
	params: BenchmarkParams,
): BenchmarkScene {
	const { frame, light } = data;
	const scene = new Scene();
	scene.background = params.mask
		? new Color(0, 0, 0)
		: new Color().setRGB(...data.clearColor);

	const { settings, aspect, near, far } = frame.camera;
	const camera = new PerspectiveCamera(settings.fovY, aspect, near, far);
	// The shared code already delivers both matrices.
	camera.matrixAutoUpdate = false;
	camera.matrixWorldAutoUpdate = false;
	const updateCamera = () => {
		camera.matrixWorld.fromArray(frame.camera.worldMatrix);
		camera.matrixWorldInverse.fromArray(frame.camera.viewMatrix);
	};
	if (params.scene === "empty") {
		return {
			scene,
			camera,
			shadowNode: null,
			shadowSide: null,
			update: updateCamera,
			dispose() {},
		};
	}

	const { sun, shadowNode } = createSun(light, params.shadow);
	const sky = new HemisphereLight();
	sky.color.setRGB(...light.sky);
	sky.groundColor.setRGB(...light.ground);
	sky.intensity = Math.PI;
	scene.add(sun, sun.target, sky);

	const materials: NodeMaterial[] = [];
	const createMaterial = (
		options: Pick<SurfaceOptions, "kind" | "instanced">,
	): NodeMaterial => {
		const material = createSurfaceMaterial({
			...options,
			mask: params.mask,
			shadowNode,
		});
		materials.push(material);
		return material;
	};

	const buildingMaterial = createMaterial({
		kind: "building",
		instanced: params.buildings === "instanced" ? {} : undefined,
	});
	for (const type of data.buildings) {
		for (const mesh of createBuildingMeshes(
			type,
			params.buildings,
			buildingMaterial,
		)) {
			mesh.name = type.name;
			mesh.castShadow = shadowNode !== null;
			mesh.receiveShadow = true;
			// Keeps the given matrix; Object3D would rebuild it from its position.
			mesh.matrixAutoUpdate = false;
			scene.add(mesh);
		}
	}

	const { width, height, data: texels } = data.boneTexture;
	const boneTexture = new DataTexture(
		texels,
		width,
		height,
		RGBAFormat,
		FloatType,
	);
	boneTexture.name = "bones";
	boneTexture.minFilter = NearestFilter;
	boneTexture.magFilter = NearestFilter;
	boneTexture.colorSpace = NoColorSpace;
	boneTexture.needsUpdate = true;

	const skinned = new Map<1 | 2, NodeMaterial>();
	const updates: (() => void)[] = [];
	for (const [i, { name, mesh, castsShadow }] of data.figures.entries()) {
		const level = frame.levels[i];
		if (!level || level.capacity === 0) continue;
		const { influences } = mesh;
		let material = skinned.get(influences);
		if (!material) {
			material = createMaterial({
				kind: "figure",
				instanced: { skin: { boneTexture, influences } },
			});
			skinned.set(influences, material);
		}
		const figures = createFigureLevel(name, mesh, level, material);
		figures.mesh.castShadow = castsShadow;
		figures.mesh.receiveShadow = true;
		scene.add(figures.mesh);
		updates.push(figures.update);
	}

	const terrain = new Mesh(
		createGeometry(data.terrain),
		createMaterial({ kind: "terrain" }),
	);
	terrain.name = "terrain";
	terrain.receiveShadow = true;
	scene.add(terrain);

	// Without a given order three sorts by the center of the bounding spheres, which says
	// nothing about instanced meshes. The other engine draws in the order of creation too.
	for (const [index, object] of scene.children.entries()) {
		object.renderOrder = index;
	}

	// Nothing but the camera moves as an object. The scene itself has to be frozen too,
	// otherwise it forces new world matrices for all children in every image.
	scene.updateMatrixWorld(true);
	scene.traverse((object) => {
		object.matrixAutoUpdate = false;
	});

	return {
		scene,
		camera,
		shadowNode,
		shadowSide: buildingMaterial.shadowSide,
		update() {
			updateCamera();
			for (const update of updates) update();
		},
		dispose() {
			const geometries = new Set<BufferGeometry>();
			scene.traverse((object) => {
				if (object instanceof Mesh) geometries.add(object.geometry);
			});
			for (const geometry of geometries) geometry.dispose();
			for (const material of materials) material.dispose();
			boneTexture.dispose();
			sun.dispose();
			sky.dispose();
		},
	};
}
