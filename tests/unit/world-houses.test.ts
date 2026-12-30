/** Whoever draws the world has to be told the houses: forgotten ones would silently be others. */
import { expect, expectTypeOf, it } from "vitest";
import { HOUSES, type Houses } from "../../src/sim/protocol";
import type { paintSteps } from "../../src/ui/land-paint";
import type { createCrowd } from "../../src/world/crowd";
import { shieldOf } from "../../src/world/houses";
import type { createRafts } from "../../src/world/rafts";
import type { drawAtlas } from "../../src/world/sprite-atlas";
import type { createSprites } from "../../src/world/sprites";
import type { createStructures } from "../../src/world/structures";
import type { WorldOptions } from "../../src/world/view";
import type { createWallView } from "../../src/world/wall-view";

/** The last parameter, `Houses | undefined` while it can be left out. */
type Last<F extends (...all: never[]) => unknown> =
	Required<Parameters<F>> extends [...unknown[], infer _]
		? Parameters<F> extends [...unknown[], infer Final]
			? Final
			: undefined
		: never;

/** Checked by `npm run typecheck`. */
it("nobody who draws can leave out the houses", () => {
	expectTypeOf<WorldOptions["houses"]>().toEqualTypeOf<Houses>();
	expectTypeOf<Last<typeof createCrowd>>().toEqualTypeOf<Houses>();
	expectTypeOf<Last<typeof createRafts>>().toEqualTypeOf<Houses>();
	expectTypeOf<Last<typeof createSprites>>().toEqualTypeOf<Houses>();
	expectTypeOf<Last<typeof createStructures>>().toEqualTypeOf<Houses>();
	expectTypeOf<Last<typeof createWallView>>().toEqualTypeOf<Houses>();
	expectTypeOf<Last<typeof drawAtlas>>().toEqualTypeOf<Houses>();
	expectTypeOf<Last<typeof paintSteps>>().toEqualTypeOf<Houses>();
});

it("the shields on the wall carry the colors of both houses", () => {
	const seen = new Set<string>();
	for (const [i, own] of HOUSES.entries()) {
		const foe = HOUSES[(i + 1) % HOUSES.length] ?? own;
		const shield = shieldOf(0, { own, foe });
		expect(shieldOf(1, { own: foe, foe: own })).toEqual(shield);
		expect(shieldOf(1, { own, foe })).not.toEqual(shield);
		seen.add(shield.join());
	}
	expect(seen.size).toBe(HOUSES.length);
});
