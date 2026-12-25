import {
	type DepthTexture,
	DirectionalLight,
	FloatType,
	type NodeFrame,
	type RenderTarget,
	ShadowNode,
} from "three/webgpu";
import type { SceneLight } from "../shared/light";

/** Members of three's ShadowNode that its type declarations leave out. */
interface ShadowNodeInternals {
	setupRenderTarget(
		shadow: unknown,
		builder: unknown,
	): { shadowMap: RenderTarget; depthTexture: DepthTexture };
	renderShadow(frame: NodeFrame): void;
}

const internals = ShadowNode.prototype as unknown as ShadowNodeInternals;

/** Three's own shadow with a 32-bit float depth map, which also counts its draw calls. */
export class SunShadowNode extends ShadowNode {
	/** Draw calls of the last shadow pass. */
	drawCalls = 0;
	depthTexture: DepthTexture | null = null;

	setupRenderTarget(shadow: unknown, builder: unknown) {
		const target = internals.setupRenderTarget.call(this, shadow, builder);
		// Three's default is 24 bit.
		target.depthTexture.type = FloatType;
		this.depthTexture = target.depthTexture;
		return target;
	}

	renderShadow(frame: NodeFrame): void {
		const info = frame.renderer?.info.render;
		const before = info?.drawCalls ?? 0;
		internals.renderShadow.call(this, frame);
		this.drawCalls = (info?.drawCalls ?? 0) - before;
	}
}

/**
 * Sun with the fixed shadow volume. `size` is the edge length of the shadow map, 0 turns
 * shadows off. The target stays at the origin.
 */
export function createSun(
	light: SceneLight,
	size: number,
): { sun: DirectionalLight; shadowNode: SunShadowNode | null } {
	const sun = new DirectionalLight();
	sun.name = "sun";
	// Three divides diffuse light by pi.
	sun.color.setRGB(...light.sun);
	sun.intensity = Math.PI;
	const volume = light.shadow;
	sun.position.set(...volume.position);
	sun.target.position.set(...volume.target);
	if (size === 0) return { sun, shadowNode: null };

	sun.castShadow = true;
	const { shadow } = sun;
	shadow.mapSize.set(size, size);
	// Three adds the bias to the depth of the receiver, so less shadow means negative.
	shadow.bias = -volume.depthBias;
	shadow.normalBias = 0;
	const { camera } = shadow;
	camera.left = -volume.halfWidth;
	camera.right = volume.halfWidth;
	camera.top = volume.halfHeight;
	camera.bottom = -volume.halfHeight;
	camera.near = volume.near;
	camera.far = volume.far;
	camera.updateProjectionMatrix();
	const shadowNode = new SunShadowNode(sun);
	shadow.shadowNode = shadowNode;
	return { sun, shadowNode };
}
