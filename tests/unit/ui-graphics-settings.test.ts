/** The level of the graphics that the player chose. Board: `DeskSettingsGraphics`. */
import { describe, expect, it, vi } from "vitest";
import { GraphicsSettings } from "../../src/ui/graphics-settings";

function memory(text: string | null = null) {
	const kept = new Map(text === null ? [] : [["auenzwist.graphics", text]]);
	return {
		getItem: (name: string) => kept.get(name) ?? null,
		setItem: (name: string, next: string) => void kept.set(name, next),
	};
}

describe("the choice of the graphics", () => {
	it("is left to the game at first", () => {
		expect(new GraphicsSettings(memory()).quality).toBe("auto");
		expect(new GraphicsSettings().quality).toBe("auto");
	});

	it("is remembered and told", () => {
		const storage = memory();
		const graphics = new GraphicsSettings(storage);
		const told = vi.fn();
		graphics.onChange = told;
		for (const quality of ["low", "medium", "high", "auto"] as const) {
			graphics.choose(quality);
			expect(graphics.quality).toBe(quality);
			expect(new GraphicsSettings(storage).quality).toBe(quality);
		}
		expect(told).toHaveBeenCalledTimes(4);
	});

	it("survives nonsense", () => {
		for (const text of [
			"{",
			"7",
			"null",
			'{"quality":"ultra"}',
			'{"quality":1}',
			'{"quality":"toString"}',
		]) {
			expect(new GraphicsSettings(memory(text)).quality, text).toBe("auto");
		}
	});

	it("works with a closed storage", () => {
		const closed = () => {
			throw new Error("closed");
		};
		const graphics = new GraphicsSettings({ getItem: closed, setItem: closed });
		graphics.choose("high");
		expect(graphics.quality).toBe("high");
	});
});
