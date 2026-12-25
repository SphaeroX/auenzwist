import { BakedVertexAnimationManager } from "@babylonjs/core/BakedVertexAnimation/bakedVertexAnimationManager";
import { Skeleton } from "@babylonjs/core/Bones/skeleton";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Camera } from "@babylonjs/core/Cameras/camera";
import { BoundingInfo } from "@babylonjs/core/Culling/boundingInfo";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import { Constants } from "@babylonjs/core/Engines/constants";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import "@babylonjs/core/Meshes/thinInstanceMesh";
import { Scene } from "@babylonjs/core/scene";
import type { BuildingType } from "../shared/buildings";
import type { Rgb } from "../shared/color";
import type { LevelInstances } from "../shared/frame-state";
import type { SkinnedMesh, StaticMesh } from "../shared/mesh";
import type { BenchmarkParams } from "../shared/params";
import type { FigureLevelData, SceneData } from "../shared/scene-data";

const ANIMATION_KIND = "bakedVertexAnimationSettingsInstanced";

/** Camera with a view matrix from outside instead of position and target. */
class PoseCamera extends Camera {
	private readonly view = Matrix.Identity();
	private moved = true;

	setView(matrix: Float32Array): void {
		Matrix.FromArrayToRef(matrix, 0, this.view);
		this.moved = true;
	}

	override _isSynchronizedViewMatrix(): boolean {
		return !this.moved;
	}

	override _getViewMatrix(): Matrix {
		this.moved = false;
		return this.view;
	}
}

export interface FigureLevelMesh {
	mesh: Mesh;
	instances: LevelInstances;
}

export interface BabylonScene {
	scene: Scene;
	camera: PoseCamera;
	/** Only levels that are drawn, near first. */
	figures: FigureLevelMesh[];
	shadows: ShadowGenerator | null;
}

const color = (rgb: Rgb): Color3 => Color3.FromArray(rgb);
const vector = (xyz: readonly number[]): Vector3 => Vector3.FromArray(xyz);

function createMaterial(name: string, scene: Scene): StandardMaterial {
	const material = new StandardMaterial(name, scene);
	material.specularColor = Color3.Black();
	material.maxSimultaneousLights = 2;
	// Triangles are counter-clockwise from outside; Babylon expects the opposite by default.
	material.sideOrientation = Constants.MATERIAL_CounterClockWiseSideOrientation;
	return material;
}

function createUnlitMaterial(
	name: string,
	shade: Color3,
	scene: Scene,
): StandardMaterial {
	const material = createMaterial(name, scene);
	material.disableLighting = true;
	material.emissiveColor = shade;
	return material;
}

interface Materials {
	terrain: StandardMaterial;
	buildings: StandardMaterial;
	figures: StandardMaterial;
}

function createMaterials(params: BenchmarkParams, scene: Scene): Materials {
	if (params.mask === null) {
		const lambert = createMaterial("lambert", scene);
		return { terrain: lambert, buildings: lambert, figures: lambert };
	}
	const black = createUnlitMaterial("black", Color3.Black(), scene);
	if (params.mask === "figures") {
		const white = createUnlitMaterial("white", Color3.White(), scene);
		return { terrain: black, buildings: black, figures: white };
	}
	// White emission minus a strong sun: only surfaces without sunlight stay white.
	const shadowed = createMaterial("shadowed", scene);
	shadowed.emissiveColor = Color3.White();
	return { terrain: shadowed, buildings: black, figures: black };
}

function createLights(
	{ light }: SceneData,
	params: BenchmarkParams,
	scene: Scene,
): DirectionalLight {
	const { shadow } = light;
	const sun = new DirectionalLight("sun", vector(light.toSun).negate(), scene);
	sun.diffuse = color(light.sun);
	sun.specular = Color3.Black();
	sun.position = vector(shadow.position);
	sun.autoUpdateExtends = false;
	sun.shadowOrthoScale = 0;
	sun.orthoLeft = -shadow.halfWidth;
	sun.orthoRight = shadow.halfWidth;
	sun.orthoBottom = -shadow.halfHeight;
	sun.orthoTop = shadow.halfHeight;
	sun.shadowMinZ = shadow.near;
	sun.shadowMaxZ = shadow.far;
	if (params.mask === "shadow") {
		sun.diffuse = new Color3(-1000, -1000, -1000);
		return sun;
	}
	const sky = new HemisphericLight("sky", Vector3.Up(), scene);
	sky.diffuse = color(light.sky);
	sky.groundColor = color(light.ground);
	sky.specular = Color3.Black();
	return sun;
}

function createShadows(
	{ light }: SceneData,
	size: number,
	sun: DirectionalLight,
): ShadowGenerator {
	const shadows = new ShadowGenerator(size, sun);
	shadows.filter = ShadowGenerator.FILTER_PCF;
	shadows.filteringQuality = ShadowGenerator.QUALITY_LOW;
	// The shader adds half of the bias to the depth in [0, 1], on both paths.
	shadows.bias = 2 * light.shadow.depthBias;
	shadows.normalBias = 0;
	// Same comparison as the generator sets up, but one texel instead of a 2x2 blend.
	shadows
		.getShadowMap()
		?.createDepthStencilTexture(Constants.LESS, false, false, 1);
	return shadows;
}

function createMesh(
	name: string,
	source: StaticMesh | SkinnedMesh,
	material: StandardMaterial,
	scene: Scene,
): Mesh {
	const mesh = new Mesh(name, scene);
	mesh.doNotSyncBoundingInfo = true;
	mesh.alwaysSelectAsActiveMesh = true;
	mesh.isPickable = false;
	mesh.setVerticesData(VertexBuffer.PositionKind, source.positions);
	mesh.setVerticesData(VertexBuffer.NormalKind, source.normals);
	mesh.setVerticesData(VertexBuffer.ColorKind, source.colors, false, 4);
	mesh.setIndices(source.indices);
	mesh.material = material;
	mesh.freezeWorldMatrix();
	return mesh;
}

function createFigures(
	{ name, mesh: source }: FigureLevelData,
	instances: LevelInstances,
	animation: BakedVertexAnimationManager,
	skeleton: Skeleton,
	material: StandardMaterial,
	withColors: boolean,
	scene: Scene,
): FigureLevelMesh {
	const mesh = createMesh(`figures ${name}`, source, material, scene);
	mesh.setVerticesData(
		VertexBuffer.MatricesIndicesKind,
		source.boneIndices,
		false,
		4,
	);
	mesh.setVerticesData(
		VertexBuffer.MatricesWeightsKind,
		source.boneWeights,
		false,
		4,
	);
	// Without a skeleton the shader only evaluates the first influence.
	mesh.skeleton = skeleton;
	mesh.numBoneInfluencers = source.influences;
	mesh.bakedVertexAnimationManager = animation;
	mesh.thinInstanceSetBuffer("matrix", instances.matrices, 16, false);
	mesh.thinInstanceSetBuffer(ANIMATION_KIND, instances.animation, 4, false);
	if (withColors) {
		mesh.thinInstanceSetBuffer("color", instances.colors, 4, false);
	}
	return { mesh, instances };
}

function createBuildingMeshes(
	type: BuildingType,
	single: boolean,
	material: StandardMaterial,
	withColors: boolean,
	scene: Scene,
): Mesh[] {
	const first = createMesh(type.name, type.mesh, material, scene);
	first.useVertexColors = withColors;
	if (!single) {
		first.thinInstanceSetBuffer("matrix", type.matrices, 16, true);
		return [first];
	}
	// A box whose bounding sphere is the given sphere; only the sphere is tested.
	const reach = Vector3.One().scale(type.boundingRadius / Math.sqrt(3));
	const center = vector(type.boundingCenter);
	return Array.from({ length: type.count }, (_, i) => {
		const mesh = i === 0 ? first : new Mesh(`${type.name} ${i}`, scene);
		if (i > 0) {
			first.geometry?.applyToMesh(mesh);
			mesh.material = material;
			mesh.isPickable = false;
			mesh.useVertexColors = withColors;
		}
		mesh.alwaysSelectAsActiveMesh = false;
		mesh.cullingStrategy = Mesh.CULLINGSTRATEGY_BOUNDINGSPHERE_ONLY;
		const world = Matrix.FromArray(type.matrices, i * 16);
		mesh.freezeWorldMatrix(world);
		mesh.setBoundingInfo(
			new BoundingInfo(center.subtract(reach), center.add(reach), world),
		);
		return mesh;
	});
}

/** Builds the scene. With `scene=empty` it only holds a camera and the clear color. */
export function createScene(
	engine: AbstractEngine,
	data: SceneData,
	params: BenchmarkParams,
): BabylonScene {
	const scene = new Scene(engine);
	scene.useRightHandedSystem = true;
	scene.clearColor =
		params.mask === null
			? Color4.FromColor3(color(data.clearColor), 1)
			: new Color4(0, 0, 0, 1);

	const { camera: pose, levels } = data.frame;
	const camera = new PoseCamera("camera", Vector3.Zero(), scene);
	camera.fov = pose.fovY;
	camera.minZ = pose.near;
	camera.maxZ = pose.far;
	camera.setView(pose.viewMatrix);
	if (params.scene === "empty") {
		return { scene, camera, figures: [], shadows: null };
	}

	const materials = createMaterials(params, scene);
	const sun = createLights(data, params, scene);
	const shadows =
		params.shadow > 0 ? createShadows(data, params.shadow, sun) : null;
	const withColors = params.mask === null;

	for (const type of data.buildings) {
		const single = params.buildings === "single";
		for (const mesh of createBuildingMeshes(
			type,
			single,
			materials.buildings,
			withColors,
			scene,
		)) {
			mesh.receiveShadows = shadows !== null;
			shadows?.addShadowCaster(mesh, false);
		}
	}

	const { boneTexture } = data;
	const animation = new BakedVertexAnimationManager(scene);
	animation.texture = RawTexture.CreateRGBATexture(
		boneTexture.data,
		boneTexture.width,
		boneTexture.height,
		scene,
		false,
		false,
		Constants.TEXTURE_NEAREST_SAMPLINGMODE,
		Constants.TEXTURETYPE_FLOAT,
	);
	// The frame comes with every instance, so the clock stands still.
	animation.time = 0;
	const skeleton = new Skeleton("placeholder", "placeholder", scene);
	const figures: FigureLevelMesh[] = [];
	for (const [index, level] of data.figures.entries()) {
		const instances = levels[index];
		if (!instances || instances.capacity === 0) continue;
		const figure = createFigures(
			level,
			instances,
			animation,
			skeleton,
			materials.figures,
			withColors,
			scene,
		);
		figure.mesh.useVertexColors = withColors;
		figure.mesh.receiveShadows = shadows !== null;
		if (level.castsShadow) shadows?.addShadowCaster(figure.mesh, false);
		figures.push(figure);
	}

	// Babylon draws in the order of creation. Terrain last, so that the depth test drops what
	// is covered; the same order as in the other engine.
	const terrain = createMesh("terrain", data.terrain, materials.terrain, scene);
	terrain.useVertexColors = withColors;
	terrain.receiveShadows = shadows !== null;
	return { scene, camera, figures, shadows };
}

/** Uploads the instances and the camera of the current image. */
export function uploadFrame(target: BabylonScene, data: SceneData): void {
	target.camera.setView(data.frame.camera.viewMatrix);
	for (const { mesh, instances } of target.figures) {
		mesh.thinInstanceCount = instances.count;
		mesh.thinInstanceBufferUpdated("matrix");
		mesh.thinInstanceBufferUpdated(ANIMATION_KIND);
		mesh.thinInstanceBufferUpdated("color");
	}
}
