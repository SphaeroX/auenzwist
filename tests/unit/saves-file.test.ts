/** The file of a match: words of the simulation, lowest byte first, nothing else. */
import { describe, expect, it } from "vitest";
import {
	fileName,
	MAX_FILE_BYTES,
	readFile,
	toBytes,
} from "../../src/saves/file";

const words = Int32Array.of(1, -2, 0x01020304, -(2 ** 31));
const file = (...parts: BlobPart[]) => new Blob(parts);

describe("the file of a match", () => {
	it("gives back the same words", async () => {
		await expect(readFile(file(toBytes(words)))).resolves.toEqual(words);
	});

	it("has the lowest byte first on every computer", () => {
		expect([...toBytes(Int32Array.of(0x01020304))]).toEqual([4, 3, 2, 1]);
	});

	it("is refused when it is empty, cut off or too large", async () => {
		await expect(readFile(file())).resolves.toBeNull();
		await expect(
			readFile(file(toBytes(words).slice(0, 7))),
		).resolves.toBeNull();
		const largest = new Uint8Array(MAX_FILE_BYTES);
		await expect(readFile(file(largest))).resolves.toHaveLength(
			MAX_FILE_BYTES / 4,
		);
		await expect(
			readFile(file(largest, new Uint8Array(4))),
		).resolves.toBeNull();
	});

	it("is not even read when it is too large", async () => {
		const huge = {
			size: MAX_FILE_BYTES + 4,
			arrayBuffer: () => Promise.reject(new Error("read")),
		};
		await expect(readFile(huge)).resolves.toBeNull();
	});

	it("is refused when it cannot be read", async () => {
		const gone = {
			size: 8,
			arrayBuffer: () => Promise.reject(new Error("moved")),
		};
		await expect(readFile(gone)).resolves.toBeNull();
	});

	it("is named after the house and the time, without a sign that a disk refuses", () => {
		expect(fileName("binsenfurt", 22_900)).toBe(
			"auenzwist-binsenfurt-38-10.auenzwist",
		);
		expect(fileName("garbenau", 0)).toBe("auenzwist-garbenau-0-00.auenzwist");
	});
});
