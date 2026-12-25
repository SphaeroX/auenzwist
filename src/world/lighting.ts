/** Summer afternoon: sun, sky and the shadow map that follows the camera. */

import { Constants } from "@babylonjs/core/Engines/constants";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Scene } from "@babylonjs/core/scene";
import type { Eye } from "./camera-rig";
import type { QualitySettings } from "./quality";

const DEGREE = Math.PI / 180;
/** From the left, a little behind the camera, 37 degrees high. */
const HEIGHT = 37 * DEGREE;
const SIDE = 34 * DEGREE;
const TO_SUN = new Vector3(
	-Math.cos(HEIGHT) * Math.cos(SIDE),
	Math.sin(HEIGHT),
	Math.cos(HEIGHT) * Math.sin(SIDE),
);
/** Metres between the shadow camera and the middle of its picture. */
const DISTANCE = 260;
const DEPTH = 520;
const BIAS_METERS = 0.22;

export interface Lighting {
	shadows: ShadowGenerator;
	/** Moves the shadow map over the visible ground. */
	follow(eye: Eye, settings: QualitySettings): void;
}

/** Metres that the middle of the shadow map may lag behind the picture. */
const LAG = 3;

/** Decides which images draw the shadow map anew. The others show the last one. */
export class ShadowPace {
	private age = Number.POSITIVE_INFINITY;
	private half = 0;
	private x = 0;
	private z = 0;

	/** `half` is half the edge of the map, `x` and `z` its middle, all in metres. */
	isDue(every: number, half: number, x: number, z: number): boolean {
		this.age++;
		const lag = Math.hypot(x - this.x, z - this.z);
		if (this.age < every && half === this.half && lag < LAG) return false;
		this.age = 0;
		this.half = half;
		this.x = x;
		this.z = z;
		return true;
	}
}

export function createLighting(
	scene: Scene,
	settings: QualitySettings,
): Lighting {
	scene.clearColor = new Color4(0.8, 0.83, 0.79, 1);
	scene.ambientColor = Color3.Black();
	scene.fogMode = Scene.FOGMODE_LINEAR;
	scene.fogColor = new Color3(0.8, 0.83, 0.77);

	const sun = new DirectionalLight("sun", TO_SUN.negate(), scene);
	sun.diffuse = Color3.FromHexString("#FFF0D9").scale(0.92);
	sun.specular = Color3.Black();
	sun.autoUpdateExtends = false;
	sun.shadowOrthoScale = 0;
	sun.shadowMinZ = 1;
	sun.shadowMaxZ = DEPTH;
	const sky = new HemisphericLight("sky", Vector3.Up(), scene);
	sky.diffuse = Color3.FromHexString("#DCE8F7").scale(0.62);
	sky.groundColor = Color3.FromHexString("#B5AA8E").scale(0.56);
	sky.specular = Color3.Black();

	const shadows = new ShadowGenerator(settings.shadowMap, sun);
	shadows.filter = ShadowGenerator.FILTER_PCF;
	shadows.filteringQuality = settings.softShadows
		? ShadowGenerator.QUALITY_MEDIUM
		: ShadowGenerator.QUALITY_LOW;
	// The shader adds half of the bias to the depth.
	shadows.bias = (2 * BIAS_METERS) / DEPTH;
	shadows.normalBias = 0;
	const map = shadows.getShadowMap();
	if (!map) throw new Error("No shadow map");
	map.wrapU = map.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;

	// Axes of the shadow picture, to move it in whole texels: otherwise edges shimmer.
	const right = Vector3.Cross(Vector3.Up(), TO_SUN).normalize();
	const up = Vector3.Cross(TO_SUN, right);
	const middle = new Vector3();
	const position = new Vector3();
	const pace = new ShadowPace();
	// Rests until the counter is reset, see `follow`.
	map.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;

	const follow = (
		{ position: eye, forward, distance }: Eye,
		{ shadowEvery }: QualitySettings,
	): void => {
		// Summer haze begins behind what the player looks at, however far the camera is.
		scene.fogStart = distance * 0.95 + 12;
		scene.fogEnd = distance * 2.2 + 340;
		// Steps in size keep the texels constant while the zoom rests.
		const half = 22 + Math.ceil((distance * 0.62) / 4) * 4;
		const reach = distance * 1.12;
		middle.set(
			(eye[0] as number) + (forward[0] as number) * reach,
			0,
			(eye[2] as number) + (forward[2] as number) * reach,
		);
		// The sun moves only together with its map, otherwise the shadows would swim.
		if (!pace.isDue(shadowEvery, half, middle.x, middle.z)) return;
		map.resetRefreshCounter();
		const texel = (2 * half) / settings.shadowMap;
		const alongRight = Math.round(Vector3.Dot(middle, right) / texel) * texel;
		const alongUp = Math.round(Vector3.Dot(middle, up) / texel) * texel;
		const alongSun = Vector3.Dot(middle, TO_SUN) + DISTANCE;
		position.set(0, 0, 0);
		right.scaleAndAddToRef(alongRight, position);
		up.scaleAndAddToRef(alongUp, position);
		TO_SUN.scaleAndAddToRef(alongSun, position);
		if (sun.orthoRight !== half) {
			sun.orthoLeft = -half;
			sun.orthoRight = half;
			sun.orthoBottom = -half;
			sun.orthoTop = half;
			sun.forceProjectionMatrixCompute();
		}
		sun.position.copyFrom(position);
	};
	return { shadows, follow };
}
