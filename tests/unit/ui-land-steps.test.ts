/** The drawn map is made while loading, in steps short enough for the page to stay awake. */
import { describe, expect, it } from "vitest";
import { planPicture, planSteps } from "../../src/ui/land-picture";
import { finish } from "../../src/world/steps";
import { newLand } from "../support/new-land";

const map = await newLand(3, 256, 4);
// Outside the tests: the shape of the ground takes most of the time, in a match the world has it.
const atOnce = planPicture(map);

describe("the plan of the drawn map", () => {
	it("comes out the same in steps and at once", () => {
		expect(finish(planSteps(map))).toEqual(atOnce);
	});

	it("pauses often, on a large land also within the long search for the shores", () => {
		const steps = planSteps(map);
		let pauses = 0;
		while (!steps.next().done) pauses++;
		expect(pauses).toBeGreaterThanOrEqual(12);
	});
});
