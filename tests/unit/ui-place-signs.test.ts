/** The two signs of a place change with every tile: a first loading would be broken off. */
import { afterEach, expect, it, vi } from "vitest";
import { fetchPlaceSigns } from "../../src/ui/parts/build-bar";

afterEach(() => vi.unstubAllGlobals());

it("fetches both signs before the first place is looked for", () => {
	const wanted: string[] = [];
	vi.stubGlobal(
		"Image",
		class {
			set src(url: string) {
				wanted.push(url.replace(/^.*\//, ""));
			}
		},
	);
	fetchPlaceSigns();
	expect(wanted).toEqual(["success.svg", "error.svg"]);
});
