import { t } from "../i18n";
import {
	type GameEvent,
	type House,
	HUMAN,
	type Snapshot,
	STANDARD_HOUSES,
} from "../sim/protocol";
import { houseName } from "./houses";
import type { FrontAt } from "./news";

const LOW_MOOD = 40;

type TurningPoint =
	"firstSquad" | "feud" | "attack" | "hungry" | "decay" | "over";

function turningPoint(event: GameEvent): TurningPoint | null {
	// The letter tells it first; without one the first announcement does.
	if (event.kind === "feud" || event.kind === "feudLetter") return "feud";
	if (event.kind === "decay") return event.a > 0 ? null : "decay";
	if (event.owner !== HUMAN) return null;
	if (event.kind === "squadReady") return "firstSquad";
	if (event.kind === "underAttack") return "attack";
	return event.kind === "hungry" ? "hungry" : null;
}

/** Counts during the match what the evaluation at its end tells. */
export class Chronicle {
	private readonly points = new Map<TurningPoint, number>();
	private lowestMood = 100;
	private residentsLeft = 0;
	private buildingsLost = 0;
	private attackedWithoutSquads = false;
	private last: Snapshot | null = null;

	constructor(
		private readonly frontAt: FrontAt = () => "town",
		private readonly foe: House = STANDARD_HOUSES.foe,
	) {}

	add(snapshot: Snapshot): void {
		this.last = snapshot;
		const mood = snapshot.players[HUMAN]?.mood ?? 100;
		this.lowestMood = Math.min(this.lowestMood, mood);
		// It may have come before the match was loaded.
		const { letter } = snapshot;
		if (letter && letter.from !== HUMAN && !this.points.has("feud")) {
			this.points.set("feud", letter.arrivedTick);
		}
		for (const event of snapshot.events) {
			const point = turningPoint(event);
			const isFar =
				point === "attack" && this.frontAt(event.x, event.y) === "field";
			if (point && !isFar && !this.points.has(point)) {
				this.points.set(point, snapshot.tick);
				if (point === "attack") {
					this.attackedWithoutSquads = !snapshot.squads.some(
						(squad) => squad.owner === HUMAN,
					);
				}
			}
			if (event.owner !== HUMAN) continue;
			if (event.kind === "residentLeft") this.residentsLeft += 1;
			if (event.kind === "buildingLost") this.buildingsLost += 1;
		}
		if (snapshot.winner !== null && !this.points.has("over")) {
			this.points.set("over", snapshot.tick);
		}
	}

	course(): { tick: number; key: TurningPoint }[] {
		return [...this.points].map(([key, tick]) => ({ key, tick }));
	}

	weaknesses(): string[] {
		const mood = this.lowestMood;
		const found: string[] = [];
		if (this.points.has("hungry")) found.push(t("end.bad.hungry", { mood }));
		else if (this.residentsLeft > 0 && mood < LOW_MOOD) {
			found.push(t("end.bad.left", { amount: this.residentsLeft, mood }));
		}
		if (this.attackedWithoutSquads) {
			found.push(t("end.bad.noSquads", { house: houseName(this.foe) }));
		}
		if (this.buildingsLost > 0) {
			found.push(t("end.bad.buildings", { amount: this.buildingsLost }));
		}
		return found;
	}

	/** Numbers of both houses, human first. */
	totals() {
		const { players = [], buildings = [] } = this.last ?? {};
		return [
			{ key: "end.residents", values: players.map((p) => p.residents) },
			{ key: "end.soldiers", values: players.map((p) => p.soldiers) },
			{ key: "end.fallen", values: players.map((p) => p.fallen) },
			{ key: "end.coins", values: players.map((p) => p.coinsEarned) },
			{
				key: "end.buildings",
				values: players.map(
					(_, owner) => buildings.filter((b) => b.owner === owner).length,
				),
			},
		] as const;
	}
}
