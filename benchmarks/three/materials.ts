/**
 * TSL materials. The figure shader repeats Babylon's baked vertex animation: four texel
 * loads per bone matrix, no blending between frames (research document, section 4).
 */

import {
	attribute,
	Fn,
	float,
	int,
	ivec2,
	mat3,
	mat4,
	normalLocal,
	textureLoad,
	varying,
	vec3,
	vec4,
} from "three/tsl";
import {
	type DataTexture,
	FrontSide,
	MeshLambertNodeMaterial,
	NodeMaterial,
	type ShadowNode,
} from "three/webgpu";
import type { MaskMode } from "../shared/params";

/** Names of the geometry attributes the shaders read, besides three's own ones. */
export const ATTRIBUTE = {
	boneIndices: "boneIndices",
	boneWeights: "boneWeights",
	/** Columns of the instance matrix. */
	matrix: ["matrix0", "matrix1", "matrix2", "matrix3"],
	animation: "animation",
	tint: "tint",
} as const;

const instanceMatrix = () => {
	const [a, b, c, d] = ATTRIBUTE.matrix;
	return mat4(
		attribute(a, "vec4"),
		attribute(b, "vec4"),
		attribute(c, "vec4"),
		attribute(d, "vec4"),
	);
};

const skinMatrix = (boneTexture: DataTexture, influences: 1 | 2) => {
	const animation = attribute(ATTRIBUTE.animation, "vec4");
	const row = int(animation.x.add(animation.z.floor())).toVar();
	const bones = attribute(ATTRIBUTE.boneIndices, "vec4");
	const weights = attribute(ATTRIBUTE.boneWeights, "vec4");
	const bone = (index: typeof bones.x) => {
		const first = int(index).mul(4).toVar();
		const column = (offset: number) =>
			textureLoad(boneTexture, ivec2(first.add(offset), row));
		return mat4(column(0), column(1), column(2), column(3));
	};
	const first = bone(bones.x).mul(weights.x);
	return influences === 1 ? first : first.add(bone(bones.y).mul(weights.y));
};

interface InstancedSurface {
	/** Skinned with this many influences, or rigid if missing. */
	skin?: { boneTexture: DataTexture; influences: 1 | 2 };
}

function placeInstances(
	material: NodeMaterial,
	{ skin }: InstancedSurface,
): void {
	const place = (withNormal: boolean) =>
		Fn(() => {
			const world = (
				skin
					? instanceMatrix().mul(skinMatrix(skin.boneTexture, skin.influences))
					: instanceMatrix()
			).toVar();
			if (withNormal) {
				// All matrices are rigid, so no inverse transpose is needed.
				normalLocal.assign(mat3(world).mul(attribute("normal", "vec3")));
			}
			return world.mul(vec4(attribute("position", "vec3"), 1)).xyz;
		})();
	material.positionNode = place(true);
	material.castShadowPositionNode = place(false);
}

export type SurfaceKind = "terrain" | "building" | "figure";

export interface SurfaceOptions {
	kind: SurfaceKind;
	mask: MaskMode | null;
	/** Shadow of the sun, `null` if shadows are off. */
	shadowNode: ShadowNode | null;
	/** Missing for objects that are placed by their own matrix. */
	instanced?: InstancedSurface;
}

export function createSurfaceMaterial({
	kind,
	mask,
	shadowNode,
	instanced,
}: SurfaceOptions): NodeMaterial {
	const material = mask ? new NodeMaterial() : new MeshLambertNodeMaterial();
	material.name = kind;
	// Without this, three draws the back faces into the shadow map.
	material.shadowSide = FrontSide;
	if (instanced) placeInstances(material, instanced);

	if (mask === "shadow" && kind === "terrain" && shadowNode) {
		material.colorNode = vec3(float(shadowNode as never).oneMinus());
	} else if (mask) {
		const white = mask === "figures" && kind === "figure";
		material.colorNode = vec3(white ? 1 : 0);
	} else {
		const color = attribute("color", "vec4");
		material.colorNode = varying(
			kind === "figure" ? color.mul(attribute(ATTRIBUTE.tint, "vec4")) : color,
		);
	}
	return material;
}
