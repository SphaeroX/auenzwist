import { describe, expect, it } from "vitest";
import {
	boneMatrixTextureBytes,
	boneQuaternionTextureBytes,
	sumMemory,
	textureBytes,
	vertexTextureBytes,
} from "../../benchmarks/shared/memory";

// Reference values: docs/research/Task_03-engine-measurement.md, section 8.2.
describe("memory calculation", () => {
	it.each([
		["measurement texture", boneMatrixTextureBytes(24, 144, 4), 230_400],
		["the same in float16", boneMatrixTextureBytes(24, 144, 2), 115_200],
		["quaternion float16", boneQuaternionTextureBytes(24, 144, 2), 55_296],
		["24 bones, 180 frames", boneMatrixTextureBytes(24, 180, 4), 288_000],
		["40 bones, 180 frames", boneMatrixTextureBytes(40, 180, 4), 472_320],
		["vertex texture", vertexTextureBytes(4_000, 180, 16), 11_520_000],
		["all levels", vertexTextureBytes(5_240, 180, 16), 15_091_200],
		["shadow depth", textureBytes(2048, 2048, 4), 16_777_216],
		["three.js target", textureBytes(1600, 900, 8), 11_520_000],
	])("computes %s", (_name, actual, expected) => {
		expect(actual).toBe(expected);
	});

	it("multiplies by the sample count", () => {
		expect(textureBytes(1600, 900, 4, 4)).toBe(23_040_000);
	});

	it("adds up entries", () => {
		expect(
			sumMemory([
				{ name: "bones", kind: "texture", bytes: 230_400 },
				{ name: "shadow", kind: "texture", bytes: 16_777_216 },
			]),
		).toBe(17_007_616);
	});
});
