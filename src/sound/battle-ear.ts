/** Decides from the states of the match what can be heard where the camera is. */

import {
	ACTIVITIES,
	ALL_TROOPS,
	FIGURE,
	PROJECTILE,
	type Siege,
	type Snapshot,
	TICKS_PER_SECOND,
	UNITS_PER_TILE,
	type WallPiece,
	type Walls,
} from "../sim/protocol";
import type { Voice } from "./voices";

export interface Heard {
	voice: Voice;
	/** 0 to 1. */
	gain: number;
	/** -1 left to 1 right. */
	pan: number;
}

/** Place that the camera looks at, its zoom from 0 to 1, and how far it is turned. */
export interface Listener {
	x: number;
	y: number;
	zoom: number;
	angle?: number;
}

export const MOST_PER_SECOND = 12;
/** Tiles at which a sound has half its strength, and from which on it is not heard. */
const HALF = 9;
const SILENT = 34;
/** Blows that one man strikes in a second, as far as anybody would tell them apart. */
const BLOWS = 0.35;
const HOOVES = 0.7;
/** Most sounds per second of one voice. */
const MOST: Readonly<Record<Voice, number>> = {
	blade: 5,
	shield: 4,
	bow: 4,
	arrow: 3,
	hooves: 3,
	wall: 2,
	timber: 2,
	mason: 1.4,
	collapse: 1,
	sling: 1,
	impact: 1,
	ram: 1.5,
	fire: 1.2,
	bees: 1.1,
};
/** Single great sounds, which nobody nearby misses, and seconds until the same may follow. */
const CERTAIN = { collapse: 1, sling: 0.3, impact: 0.3, ram: 0.3 } as const;
type Certain = keyof typeof CERTAIN;
/** Hammers of masons and carpenters at one site. */
const HAMMERS = 1.2;

const [FIGHT, WALK] = [ACTIVITIES.indexOf("fight"), ACTIVITIES.indexOf("walk")];
const RIDER = ALL_TROOPS.indexOf("mountedKnight");
const SHIELDS = (["shieldBearer", "footKnight", "mountedKnight"] as const).map(
	(kind) => ALL_TROOPS.indexOf(kind),
);

/** All sources of one voice in a state. */
interface Choir {
	/** Expected number of sounds in this step. */
	expected: number;
	strength: number;
	pan: number;
}

export class BattleEar {
	private tick = -1;
	private flying = new Map<number, readonly [number, number]>();
	private health = new Map<number, number>();
	private pieces: readonly WallPiece[] = [];
	private wallHealth = new Map<number, number>();
	private siege: Siege | null = null;
	/** Work and hit points of every device. */
	private gear = new Map<number, { work: number; hp: number; site: number }>();
	private stones = new Map<number, readonly [number, number]>();
	private readonly last = new Map<Certain, number>();
	/** Sounds that may still follow at once. */
	private left = 3;

	constructor(private readonly random: () => number = Math.random) {}

	/** The walls as they stand now. They change seldom and come on their own. */
	hearWalls({ pieces }: Walls): void {
		this.pieces = pieces;
	}

	/** Gear, fires, bees and stones as they are now. */
	hearSiege(siege: Siege): void {
		this.siege = siege;
	}

	hear(snapshot: Snapshot, listener: Listener): Heard[] {
		const steps = snapshot.tick - this.tick;
		const isFirst = this.tick < 0;
		if (steps === 0) return [];
		this.tick = snapshot.tick;
		const seconds = Math.min(5, Math.max(1, steps)) / TICKS_PER_SECOND;
		const choirs = this.gather(snapshot, listener, seconds);
		if (isFirst) return [];
		this.left = Math.min(3, this.left + MOST_PER_SECOND * seconds);
		const heard: Heard[] = [];
		// Nobody misses a wall that falls beside him.
		for (const voice of Object.keys(CERTAIN) as Certain[]) {
			const single = choirs.get(voice);
			choirs.delete(voice);
			const last = this.last.get(voice) ?? Number.NEGATIVE_INFINITY;
			const pause = CERTAIN[voice] * TICKS_PER_SECOND;
			if (!single || this.tick - last < pause) continue;
			this.last.set(voice, this.tick);
			const { strength, pan } = single;
			heard.push({ voice, gain: Math.min(1, strength), pan });
		}
		for (const [voice, { expected, strength, pan }] of choirs) {
			const chance = Math.min(expected, MOST[voice] * seconds);
			if (this.left < 1 || this.random() >= chance) continue;
			this.left--;
			const even = 0.7 + 0.3 * this.random();
			heard.push({
				voice,
				gain: Math.min(1, strength * even),
				pan: Math.max(-1, Math.min(1, pan + (this.random() - 0.5) * 0.4)),
			});
		}
		return heard;
	}

	private gather(
		snapshot: Snapshot,
		{ x, y, zoom, angle = 0 }: Listener,
		seconds: number,
	): Map<Voice, Choir> {
		const choirs = new Map<Voice, Choir>();
		const height = 0.35 + 0.65 * Math.min(1, Math.max(0, zoom));
		const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
		const add = (voice: Voice, atX: number, atY: number, often: number) => {
			const [dx, dy] = [atX - x, atY - y];
			const far = Math.hypot(dx, dy);
			if (far >= SILENT) return;
			const near = (1 - far / SILENT) / (1 + (far / HALF) ** 2);
			const strength = near * height;
			const choir = choirs.get(voice) ?? { expected: 0, strength: 0, pan: 0 };
			choir.expected += often;
			// The nearest one is heard, not the sum.
			if (strength > choir.strength) {
				choir.strength = strength;
				choir.pan = Math.max(-0.8, Math.min(0.8, (dx * cos + dy * sin) / 16));
			}
			choirs.set(voice, choir);
		};

		const { figures, figureCount } = snapshot;
		for (let i = 0; i < figureCount; i++) {
			const at = i * FIGURE.stride;
			const troop = figures[at + FIGURE.troop] as number;
			const activity = figures[at + FIGURE.activity] as number;
			const isRiding = troop === RIDER && activity === WALK;
			if (troop < 0 || (activity !== FIGHT && !isRiding)) continue;
			const atX = (figures[at + FIGURE.x] as number) / UNITS_PER_TILE;
			const atY = (figures[at + FIGURE.y] as number) / UNITS_PER_TILE;
			const voice = isRiding
				? "hooves"
				: SHIELDS.includes(troop)
					? "shield"
					: "blade";
			add(voice, atX, atY, (isRiding ? HOOVES : BLOWS) * seconds);
		}

		const { projectiles, projectileCount } = snapshot;
		const flying = new Map<number, readonly [number, number]>();
		for (let i = 0; i < projectileCount; i++) {
			const at = i * PROJECTILE.stride;
			const id = projectiles[at + PROJECTILE.id] as number;
			const tile = (part: number) =>
				(projectiles[at + part] as number) / UNITS_PER_TILE;
			flying.set(id, [tile(PROJECTILE.toX), tile(PROJECTILE.toY)]);
			if (this.flying.has(id)) continue;
			add("bow", tile(PROJECTILE.fromX), tile(PROJECTILE.fromY), 0.5);
		}
		for (const [id, [atX, atY]] of this.flying) {
			if (!flying.has(id)) add("arrow", atX, atY, 0.4);
		}
		this.flying = flying;

		const health = new Map<number, number>();
		for (const { id, hp, x: atX, y: atY } of snapshot.buildings) {
			health.set(id, hp);
			if (hp < (this.health.get(id) ?? hp)) {
				add("wall", atX + 1, atY + 1, 1.5 * seconds);
			}
		}
		this.health = health;

		for (const { kind, x: atX, y: atY } of snapshot.events) {
			if (kind === "wallLost") add("collapse", atX + 0.5, atY + 0.5, 1);
		}
		const wallHealth = new Map<number, number>();
		/** The masons of a side work at one piece after the other. */
		const sites = new Map<number, WallPiece>();
		for (const piece of this.pieces) {
			const { id, hp, part, owner, isUp, becomes } = piece;
			wallHealth.set(id, hp);
			const before = this.wallHealth.get(id) ?? hp;
			const isWood = part === "palisade" || part === "palisadeGate";
			const [atX, atY] = [piece.x + 0.5, piece.y + 0.5];
			if (hp < before) {
				add(isWood ? "timber" : "wall", atX, atY, 1.5 * seconds);
			} else if (hp > before) {
				add(isWood ? "timber" : "mason", atX, atY, HAMMERS * seconds);
			}
			const next = sites.get(owner);
			const isSite = !isUp || becomes !== null;
			if (isSite && (!next || piece.readyTick < next.readyTick)) {
				sites.set(owner, piece);
			}
		}
		for (const { x: atX, y: atY, part, becomes } of sites.values()) {
			const isWood = (becomes ?? part).startsWith("palisade");
			const voice = isWood ? "timber" : "mason";
			add(voice, atX + 0.5, atY + 0.5, HAMMERS * seconds);
		}
		this.wallHealth = wallHealth;
		if (this.siege) this.gatherSiege(this.siege, add, seconds);
		return choirs;
	}

	private gatherSiege(
		{ gear, fires, swarms, stones }: Siege,
		add: (voice: Voice, x: number, y: number, often: number) => void,
		seconds: number,
	): void {
		const known = new Map<number, { work: number; hp: number; site: number }>();
		for (const { id, kind, x, y, hp, work, workLeft: site } of gear) {
			known.set(id, { work, hp, site });
			const before = this.gear.get(id);
			if (!before) continue;
			if (site < before.site) add("timber", x, y, HAMMERS * seconds);
			if (hp < before.hp) add("timber", x, y, 1.5 * seconds);
			// A full stroke begins anew only after it hit.
			const isBlow = kind === "ram" && work < before.work && site === 0;
			if (isBlow) add("ram", x, y, 1);
		}
		this.gear = known;
		const flying = new Map<number, readonly [number, number]>();
		for (const { id, from, to } of stones) {
			flying.set(id, [to.x, to.y]);
			if (!this.stones.has(id)) add("sling", from.x, from.y, 1);
		}
		for (const [id, [x, y]] of this.stones) {
			if (!flying.has(id)) add("impact", x, y, 1);
		}
		this.stones = flying;
		for (const { x, y, ticksLeft } of fires) {
			if (ticksLeft > 0) add("fire", x + 0.5, y + 0.5, 1.2 * seconds);
		}
		for (const { x, y, burnTicks } of gear) {
			if (burnTicks > 0) add("fire", x, y, 1.2 * seconds);
		}
		for (const { x, y, ticksLeft } of swarms) {
			if (ticksLeft > 0) add("bees", x, y, 1.1 * seconds);
		}
	}
}
