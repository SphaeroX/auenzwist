import { describe, expect, it } from "vitest";
import german from "../../src/i18n/de.json";
import { chooseTexts } from "../../src/i18n/index";

const found = { "./de.json": german, "./xx.json": { "start.play": "Xx" } };

describe("a further language file", () => {
	it("is taken for a browser that asks for it", () => {
		expect(chooseTexts(["xx-YY", "de"], found)["start.play"]).toBe("Xx");
	});

	it("shows German where it has no text", () => {
		const texts = chooseTexts(["xx"], found);
		expect(texts["start.keys"]).toBe(german["start.keys"]);
	});

	it("changes nothing for all others", () => {
		expect(chooseTexts(["fr", "de-DE"], found)).toEqual(german);
		expect(chooseTexts([], found)).toEqual(german);
	});
});
