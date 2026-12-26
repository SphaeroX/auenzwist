/** Everything is drawn once while loading, so nothing stops the picture later. */
import { describe, expect, it } from "vitest";
import { drawHidden } from "../../src/world/warm-up";

function fakeMesh(isOn: boolean, count: number) {
	let isEnabled = isOn;
	return {
		thinInstanceCount: count,
		hasThinInstances: count > 0,
		isEnabled: () => isEnabled,
		setEnabled: (value: boolean) => {
			isEnabled = value;
		},
	};
}

describe("drawing hidden models once", () => {
	it("shows them for the drawing only, each with a single instance", async () => {
		const seen = fakeMesh(true, 7);
		const hidden = fakeMesh(false, 32);
		const plain = fakeMesh(false, 0);
		const drawn: unknown[] = [];
		await drawHidden([seen, hidden, plain], async () => {
			drawn.push(
				[seen, hidden, plain].map((mesh) => [
					mesh.isEnabled(),
					mesh.thinInstanceCount,
				]),
			);
		});
		expect(drawn).toEqual([
			[
				[true, 7],
				[true, 1],
				[true, 0],
			],
		]);
		expect(hidden.isEnabled()).toBe(false);
		expect(hidden.thinInstanceCount).toBe(32);
		expect(plain.isEnabled()).toBe(false);
	});

	it("hides them again even if the drawing fails", async () => {
		const hidden = fakeMesh(false, 4);
		const failed = drawHidden([hidden], () => Promise.reject(new Error("no")));
		await expect(failed).rejects.toThrow("no");
		expect(hidden.isEnabled()).toBe(false);
		expect(hidden.thinInstanceCount).toBe(4);
	});
});
