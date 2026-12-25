import { describe, expect, it } from "vitest";
import {
	CAMERA,
	createCamera,
	sphereInView,
	updateCamera,
} from "../../benchmarks/shared/camera";

const degrees = (value: number): number => (value * Math.PI) / 180;

describe("camera", () => {
	it("starts at the documented pose", () => {
		const camera = createCamera(1600 / 900);
		updateCamera(camera, 0);
		expect([...camera.position]).toEqual([0, 14, 100]);
		expect(camera.fovY).toBeCloseTo(degrees(45), 12);
		expect([camera.near, camera.far]).toEqual([1, 400]);
		expect(camera.forward[0]).toBeCloseTo(0, 12);
		expect(camera.forward[1]).toBeCloseTo(-Math.sin(degrees(26)), 12);
		expect(camera.forward[2]).toBeCloseTo(-Math.cos(degrees(26)), 12);
	});

	it("pans by 4 degrees over 600 images", () => {
		const camera = createCamera(1);
		const heading = (image: number): number => {
			updateCamera(camera, image);
			return Math.atan2(
				-(camera.forward[0] as number),
				-(camera.forward[2] as number),
			);
		};
		expect(heading(150)).toBeCloseTo(degrees(4), 10);
		expect(heading(300)).toBeCloseTo(0, 10);
		expect(heading(450)).toBeCloseTo(degrees(-4), 10);
		expect(heading(600)).toBeCloseTo(0, 10);
	});

	it("keeps an orthonormal right-handed basis", () => {
		const camera = createCamera(1);
		updateCamera(camera, 77);
		const [r, u, f] = [camera.right, camera.up, camera.forward].map((v) => [
			...v,
		]) as [number[], number[], number[]];
		const cross = (a: number[], b: number[]): number[] =>
			[0, 1, 2].map((i) => {
				const j = (i + 1) % 3;
				const k = (i + 2) % 3;
				return (
					(a[j] as number) * (b[k] as number) -
					(a[k] as number) * (b[j] as number)
				);
			});
		cross(r, u).forEach((value, axis) => {
			expect(value).toBeCloseTo(-(f[axis] as number), 12);
		});
		expect(Math.hypot(...r)).toBeCloseTo(1, 12);
		expect(Math.hypot(...u)).toBeCloseTo(1, 12);
	});

	it("provides a view matrix that inverts the world matrix", () => {
		const camera = createCamera(1);
		updateCamera(camera, 123);
		for (let row = 0; row < 4; row++) {
			for (let column = 0; column < 4; column++) {
				let sum = 0;
				for (let i = 0; i < 4; i++) {
					sum +=
						(camera.viewMatrix[i * 4 + row] as number) *
						(camera.worldMatrix[column * 4 + i] as number);
				}
				expect(sum).toBeCloseTo(row === column ? 1 : 0, 4);
			}
		}
	});

	it("tests spheres against all six planes", () => {
		const camera = createCamera(1, {
			...CAMERA,
			pitch: 0,
			height: 0,
			footZ: 0,
		});
		updateCamera(camera, 0);
		// View along -z with 45 degrees: half height at distance 10 is 4.1421 m.
		const edge = 10 * Math.tan(degrees(22.5));
		const reach = 1 / Math.cos(degrees(22.5));
		expect(sphereInView(camera, 0, 0, -10, 1)).toBe(true);
		expect(sphereInView(camera, 0, 0, 10, 1)).toBe(false);
		expect(sphereInView(camera, 0, 0, -400.9, 1)).toBe(true);
		expect(sphereInView(camera, 0, 0, -401.1, 1)).toBe(false);
		expect(sphereInView(camera, 0, 0, 0.1, 1)).toBe(false);
		for (const sign of [-1, 1]) {
			expect(
				sphereInView(camera, sign * (edge + reach - 0.01), 0, -10, 1),
			).toBe(true);
			expect(
				sphereInView(camera, sign * (edge + reach + 0.01), 0, -10, 1),
			).toBe(false);
			expect(
				sphereInView(camera, 0, sign * (edge + reach - 0.01), -10, 1),
			).toBe(true);
			expect(
				sphereInView(camera, 0, sign * (edge + reach + 0.01), -10, 1),
			).toBe(false);
		}
	});
});
