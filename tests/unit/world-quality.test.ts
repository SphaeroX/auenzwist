import { describe, expect, it } from "vitest";
import {
	FrameClock,
	isIntel,
	QUALITY_SETTINGS,
	QualityGovernor,
	renderSize,
	startQuality,
} from "../../src/world/quality";

describe("quality", () => {
	it("starts low on Intel and software graphics, higher elsewhere", () => {
		expect(startQuality("ANGLE (Intel, Intel(R) UHD Graphics)")).toBe("low");
		expect(startQuality("Google SwiftShader")).toBe("low");
		expect(startQuality("NVIDIA GeForce RTX 4080")).toBe("high");
		expect(startQuality("something unknown")).toBe("medium");
		expect(isIntel("intel gen-12lp")).toBe(true);
		expect(isIntel("nvidia lovelace")).toBe(false);
	});

	it("draws low with the pixels of 1200 x 675 in the shape of the canvas", () => {
		expect(renderSize("low", 1920, 1080, 1)).toEqual({
			width: 1200,
			height: 675,
		});
		const wide = renderSize("low", 3440, 1440, 1);
		expect(wide.width / wide.height).toBeCloseTo(3440 / 1440, 2);
		expect(wide.width * wide.height).toBeLessThanOrEqual(1200 * 675 * 1.01);
		expect(renderSize("low", 800, 450, 1)).toEqual({ width: 800, height: 450 });
	});

	it("gives low a shadow map of 1024 with near figures only", () => {
		expect(QUALITY_SETTINGS.low).toMatchObject({
			shadowMap: 1024,
			shadowLevels: 1,
		});
	});

	it("lowers itself after lasting slow images, not after a single one", () => {
		const governor = new QualityGovernor("high");
		for (let i = 0; i < 200; i++) governor.add(12);
		governor.add(400);
		expect(governor.quality).toBe("high");
		for (let i = 0; i < 400; i++) governor.add(45);
		expect(governor.quality).not.toBe("high");
		for (let i = 0; i < 2000; i++) governor.add(45);
		expect(governor.quality).toBe("low");
	});

	it("reports the mean of the last 60 images and skips pauses", () => {
		const clock = new FrameClock();
		let now = 0;
		for (let i = 0; i < 100; i++) {
			now += 20;
			clock.tick(now);
		}
		expect(clock.mean).toBeCloseTo(20, 5);
		clock.tick(now + 30_000);
		expect(clock.mean).toBeCloseTo(20, 5);
	});
});
