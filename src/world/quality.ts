/** Quality levels, their choice by GPU and the measured frame time. */

import type { Quality } from "./view";

export interface QualitySettings {
	/** Most pixels of the picture. */
	maxPixels: number;
	/** Device pixels per CSS pixel at most. */
	maxRatio: number;
	shadowMap: number;
	/** The shadow map is drawn anew for every so many images. */
	shadowEvery: number;
	/** Figure levels that cast a shadow, from near on. */
	shadowLevels: number;
	/** Most figures drawn in the near and in the middle level. */
	figureLimits: readonly [number, number];
	/** Metres up to which trees show all leaves, at the middle zoom. */
	treeDistance: number;
	softShadows: boolean;
	/** Standing corn and further small things without use for the game. */
	fineDetail: boolean;
	/** Pixels per side of the picture of the ground on a large land. */
	largeGround: number;
}

export const QUALITY_SETTINGS: Record<Quality, QualitySettings> = {
	low: {
		maxPixels: 1200 * 675,
		maxRatio: 1,
		shadowMap: 1024,
		shadowEvery: 2,
		shadowLevels: 1,
		figureLimits: [24, 90],
		treeDistance: 70,
		softShadows: false,
		fineDetail: false,
		largeGround: 2560,
	},
	medium: {
		maxPixels: 1920 * 1080,
		maxRatio: 1,
		shadowMap: 2048,
		shadowEvery: 1,
		shadowLevels: 2,
		figureLimits: [60, 220],
		treeDistance: 130,
		softShadows: false,
		fineDetail: true,
		largeGround: 3200,
	},
	high: {
		maxPixels: 3440 * 1440,
		maxRatio: 2,
		shadowMap: 4096,
		shadowEvery: 1,
		shadowLevels: 3,
		figureLimits: [60, 220],
		treeDistance: 260,
		softShadows: true,
		fineDetail: true,
		largeGround: 3200,
	},
};

const ORDER: readonly Quality[] = ["low", "medium", "high"];

export function isIntel(gpu: string): boolean {
	return /intel/i.test(gpu);
}

export function startQuality(gpu: string): Quality {
	if (isIntel(gpu) || /swiftshader|llvmpipe|basic render/i.test(gpu)) {
		return "low";
	}
	return /nvidia|geforce|radeon rx|apple m/i.test(gpu) ? "high" : "medium";
}

/** Size of the picture in pixels for a canvas in CSS pixels. */
export function renderSize(
	quality: Quality,
	cssWidth: number,
	cssHeight: number,
	deviceRatio: number,
): { width: number; height: number } {
	const { maxPixels, maxRatio } = QUALITY_SETTINGS[quality];
	const wanted = Math.min(deviceRatio, maxRatio);
	const pixels = cssWidth * cssHeight * wanted * wanted;
	const scale = wanted * Math.min(1, Math.sqrt(maxPixels / pixels));
	return {
		width: Math.max(1, Math.round(cssWidth * scale)),
		height: Math.max(1, Math.round(cssHeight * scale)),
	};
}

const WINDOW = 60;
/** Longer gaps are pauses of the page, not slow images. */
const LONGEST = 1000;

/** Time between images. */
export class FrameClock {
	private readonly times = new Float64Array(WINDOW);
	private filled = 0;
	private next = 0;
	private sum = 0;
	private last: number | null = null;

	/** Returns the time since the last image, or `null` after a pause. */
	tick(now: number): number | null {
		const time = this.last === null ? null : now - this.last;
		this.last = now;
		if (time === null || time <= 0 || time > LONGEST) return null;
		if (this.filled === WINDOW) this.sum -= this.times[this.next] as number;
		else this.filled++;
		this.times[this.next] = time;
		this.sum += time;
		this.next = (this.next + 1) % WINDOW;
		return time;
	}

	get mean(): number {
		return this.filled === 0 ? 0 : this.sum / this.filled;
	}
}

/** Above this an image is slow: the goal are 60 a second. */
const SLOW_MS = 22;
/** Images of a page that something holds at 30 a second, for example to save power. */
const CAPPED_MS = 33;
const CAPPED_RANGE = 1.5;
/** Images judged together, and groups in a row before the quality changes. */
const GROUP = 60;
const PATIENCE = 3;

/**
 * Lowers the quality when images stay slow. It rises only once: when even the lowest level
 * stays at 30 images, less quality does not help, and from then on 30 are good enough.
 */
export class QualityGovernor {
	private times: number[] = [];
	private slowGroups = 0;
	private cappedGroups = 0;
	private hasReturned = false;
	private readonly first: Quality;

	constructor(
		public quality: Quality,
		/** Chosen by the player: never changes. */
		private readonly isFixed = false,
	) {
		this.first = quality;
	}

	/** Forgets the images, not what was learned from them. */
	restart(): void {
		this.times.length = 0;
		this.slowGroups = 0;
		this.cappedGroups = 0;
	}

	/** Returns true when the quality changed. */
	add(ms: number): boolean {
		if (this.isFixed) return false;
		this.times.push(ms);
		if (this.times.length < GROUP) return false;
		// The median ignores single hitches.
		const median = this.times.sort((a, b) => a - b)[GROUP / 2] as number;
		this.times.length = 0;
		const next = this.judge(median);
		if (!next) return false;
		this.restart();
		this.quality = next;
		return true;
	}

	/** The level to change to, if any. */
	private judge(median: number): Quality | undefined {
		const isCapped = Math.abs(median - CAPPED_MS) <= CAPPED_RANGE;
		const limit = this.hasReturned ? CAPPED_MS + CAPPED_RANGE : SLOW_MS;
		this.slowGroups = median > limit ? this.slowGroups + 1 : 0;
		this.cappedGroups = isCapped ? this.cappedGroups + 1 : 0;
		const lower = ORDER[ORDER.indexOf(this.quality) - 1];
		if (lower) return this.slowGroups < PATIENCE ? undefined : lower;
		if (this.hasReturned || this.quality === this.first) return undefined;
		if (this.cappedGroups < PATIENCE) return undefined;
		this.hasReturned = true;
		return this.first;
	}
}

/** Kept by the page until it is loaded anew, so that each match profits from the one before. */
export interface QualityMemory {
	governor?: QualityGovernor;
}

export function governorFor(
	wanted: Quality | "auto",
	gpu: string,
	memory: QualityMemory,
): QualityGovernor {
	if (wanted !== "auto") return new QualityGovernor(wanted, true);
	memory.governor ??= new QualityGovernor(startQuality(gpu));
	memory.governor.restart();
	return memory.governor;
}
