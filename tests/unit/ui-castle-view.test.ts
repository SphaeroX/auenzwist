/** The camera shows the whole castle and the square before it, clear of the panels. */
import { describe, expect, it } from "vitest";
import { castleZoom } from "../../src/ui/camera";
import { Match } from "../../src/ui/match";
import { buildingModel } from "../../src/world/building-models";
import { CameraRig } from "../../src/world/camera-rig";
import { FakeSim, FakeWorld } from "../support/fakes";
import { createMap, definitions } from "../support/state";

const SIZE = 8;
/** CSS pixels taken by the bar at the top, the buttons at the bottom, the guide at the right. */
const HEADER = 56;
const BUTTONS = 72;
const GUIDE = { width: 365, bottom: 300 };
const { positions } = buildingModel("castle", SIZE, 0).mesh;

function viewOf(width: number, height: number, angle = 0) {
	const rig = new CameraRig({ heightAt: () => 0 }, { width: 96, height: 96 });
	rig.setViewport(width, height);
	rig.lookAt(44, 44, true);
	rig.rotate(angle);
	rig.zoom(castleZoom(SIZE) - rig.pose().zoom);
	rig.lookAt(44, 44, true);
	for (let now = 0; now < 3000; now += 16) rig.update(now);
	return rig;
}

describe("view of the castle", () => {
	const screens = [
		[1280, 720],
		[1366, 768],
		[1600, 900],
		[1920, 1080],
	] as const;

	it.each(screens)("fits on %i x %i", (width, height) => {
		for (const angle of [0, 1, 2, 3].map((turn) => (turn * Math.PI) / 2)) {
			const rig = viewOf(width, height, angle);
			for (let i = 0; i < positions.length; i += 30) {
				const [x = 0, y = 0, z = 0] = positions.slice(i, i + 3);
				const at = rig.toScreen(44 + x / 4, 44 + z / 4, y);
				expect(at?.y).toBeGreaterThan(HEADER);
				expect(at?.y).toBeLessThan(height - BUTTONS);
				const isBesideGuide =
					(at?.x ?? 0) < width - GUIDE.width || (at?.y ?? 0) > GUIDE.bottom;
				expect(isBesideGuide).toBe(true);
			}
		}
	});

	it.each(screens)("leaves room for squads at the gate on %i x %i", (w, h) => {
		const at = viewOf(w, h).toScreen(44, 48 + 4, 0);
		expect(at?.y).toBeLessThan(h - BUTTONS);
	});

	const matchWith = (zoom: number) => {
		const calls: string[] = [];
		class Eye extends FakeWorld {
			override camera() {
				return { ...super.camera(), zoom };
			}
			override zoom(amount: number) {
				calls.push(`zoom ${amount.toFixed(2)}`);
			}
			override lookAt(x: number, y: number) {
				calls.push(`look ${x} ${y}`);
			}
		}
		const match = new Match({
			sim: new FakeSim(),
			world: new Eye(),
			map: createMap(),
			definitions,
			guide: false,
			now: () => 0,
		});
		match.act("showCastle");
		return calls;
	};

	it("steps back to show the whole castle, and before it moves there", () => {
		const step = castleZoom(6) - 0.9;
		expect(matchWith(0.9)).toEqual([`zoom ${step.toFixed(2)}`, "look 13 63"]);
	});

	it("keeps the distance of someone who is farther away", () => {
		expect(matchWith(0.1)).toEqual(["look 13 63"]);
	});

	it("does not step back twice when the key is pressed again while gliding", () => {
		const rig = new CameraRig({ heightAt: () => 0 }, { width: 96, height: 96 });
		rig.update(0);
		rig.zoom(-0.3);
		rig.update(16);
		expect(rig.pose().zoom).toBeCloseTo(0.15);
	});
});
