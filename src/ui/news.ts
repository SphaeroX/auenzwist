import { t } from "../i18n";
import {
	ADVANCES,
	ALL_TROOPS,
	EVERY_BUILDING,
	type EventKind,
	type GameEvent,
	GEAR,
	type House,
	HUMAN,
	OUTWALL_ID,
	STANDARD_HOUSES,
	WALL_PARTS,
} from "../sim/protocol";
import { houseName } from "./houses";

export type Tone = "info" | "success" | "warning" | "error";

export interface Message {
	tone: Tone;
	text: string;
	/** Tile to look at. */
	place: { x: number; y: number } | null;
	/** Milliseconds of the page clock. */
	until: number;
	/** How long it is shown, where that is not the time of its tone. */
	shownMs?: number;
	/** Told only once in a match: waits when something else is shown. */
	once?: boolean;
	/** Words of a house. `title` tells what it does. Gives way to everything else. */
	saying?: { house: House; title: string };
}

const SHOWN_MS: Record<Tone, number> = {
	info: 6000,
	success: 5000,
	warning: 9000,
	error: 4000,
};
/** A fight in the field is told at most this often. */
const FIELD_PAUSE_MS = 60_000;
/** The same goes for people who come and go one by one. */
const FOLK_PAUSE_MS = 60_000;

/** A message that waited longer than this is no news any more. */
const WAIT_MS = 60_000;
/** Whoever could read a message for so long needs no second look. */
const READ_MS = 4000;

/** Where the own side is hit. */
export type Front = "castle" | "town" | "field";
export type FrontAt = (x: number, y: number) => Front;
/** Whether this device stands before a gate. */
export type IsAtGate = (gear: number) => boolean;

/** People leave one by one, and a whole army can stand before the same closed way. */
const REPEATED: ReadonlySet<EventKind> = new Set([
	"residentLeft",
	"noWay",
	"wallAttacked",
	"sappersWait",
	"gearBurns",
	"wallBurns",
	"fireOut",
	"menOnWall",
	"ladderAtWall",
]);

/** News of the whole land: there is nothing to look at. */
const PLACELESS: ReadonlySet<EventKind> = new Set(["feud", "decay"]);

const RANK: Record<Tone, number> = {
	info: 0,
	success: 0,
	warning: 1,
	error: 2,
};

/** `feudLetter` is no news here: the letter itself is shown, or `Match` tells of it. */
function describe(
	event: GameEvent,
	frontAt: FrontAt,
	isAtGate: IsAtGate,
	house: string,
): { tone: Tone; text: string } | null {
	const building = EVERY_BUILDING[event.a];
	const troop = ALL_TROOPS[event.a];
	const own = event.owner === HUMAN;
	switch (event.kind) {
		case "buildingFinished":
			return own && building
				? {
						tone: "success",
						text: t("news.buildingFinished", {
							name: t(`building.${building}.name`),
						}),
					}
				: null;
		case "buildingLost": {
			if (!building) return null;
			const name = t(`building.${building}.name`);
			return own
				? { tone: "warning", text: t("news.buildingLost", { name }) }
				: {
						tone: "success",
						text: t("news.enemyBuildingLost", { house, name }),
					};
		}
		case "squadReady":
			return own && troop
				? {
						tone: "success",
						text: t("news.squadReady", { name: t(`troop.${troop}.name`) }),
					}
				: null;
		case "squadLost": {
			if (!troop) return null;
			const name = t(`troop.${troop}.name`);
			return own
				? { tone: "warning", text: t("news.squadLost", { name }) }
				: { tone: "success", text: t("news.enemySquadLost", { house, name }) };
		}
		case "underAttack":
			return own ? describeAttack(frontAt(event.x, event.y), house) : null;
		case "feud":
			return { tone: "warning", text: t("news.feud", { house }) };
		case "decay":
			return {
				tone: "warning",
				text:
					event.a > 0
						? t("news.decaySoon", { minutes: Math.round(event.a / 60) })
						: t("news.decay", { house }),
			};
		case "hungry":
			return own ? { tone: "warning", text: t("news.hungry") } : null;
		case "residentLeft":
			return own ? { tone: "warning", text: t("folk.movement.leaving") } : null;
		case "noWay":
			return own ? { tone: "warning", text: t("reason.unreachable") } : null;
		case "wallLost": {
			if (!own)
				return { tone: "success", text: t("news.enemyWallLost", { house }) };
			const part =
				event.a === OUTWALL_ID ? "outwall" : (WALL_PARTS[event.a] ?? "wall");
			const name = part === "palisadeGate" ? "gate" : part;
			return { tone: "warning", text: t(`news.wallLost.${name}`) };
		}
		case "menFellWithWall": {
			if (!own) return null;
			const text =
				event.a === 1
					? t("news.manFell")
					: t("news.menFell", { amount: event.a });
			return { tone: "warning", text };
		}
		case "wallAttacked":
			return own ? { tone: "warning", text: t("news.wallAttacked") } : null;
		case "researchDone": {
			const advance = ADVANCES[event.a];
			return own && advance
				? { tone: "success", text: t(`research.${advance}.done`) }
				: null;
		}
		case "researchHalted":
			return own ? { tone: "warning", text: t("news.scribesMissing") } : null;
		case "marketDayOver":
			return own ? { tone: "info", text: t("news.marketDayOver") } : null;
		case "encirclementBegins":
			return own
				? { tone: "warning", text: t("news.encircled", { house }) }
				: { tone: "success", text: t("news.foeEncircled", { house }) };
		case "encirclementEnds":
			return own
				? { tone: "success", text: t("news.ringOpen") }
				: { tone: "warning", text: t("news.foeRingOpen", { house }) };
		case "keepHolds":
			return own
				? { tone: "warning", text: t("news.keepHolds") }
				: { tone: "warning", text: t("news.foeKeepHolds", { house }) };
		case "wallMended":
			return own ? { tone: "success", text: t("news.wallMended") } : null;
		case "sappersWait":
			return own
				? {
						tone: "warning",
						text: t(event.a === 0 ? "news.noWood" : "news.noStone"),
					}
				: null;
		default:
			return describeSiege(event, own, isAtGate);
	}
}

function describeSiege(
	event: GameEvent,
	own: boolean,
	isAtGate: IsAtGate,
): { tone: Tone; text: string } | null {
	if (event.kind === "menOnWall") {
		return own
			? { tone: "success", text: t("news.ownMenOnWall") }
			: { tone: "warning", text: t("news.menOnWall") };
	}
	if (!own) return null;
	const gear = GEAR[event.a] ?? "ladder";
	switch (event.kind) {
		case "gearReady":
			return { tone: "success", text: t(`news.gearReady.${gear}`) };
		case "gearLost":
			return { tone: "warning", text: t(`news.gearLost.${gear}`) };
		case "gearBurns":
			return { tone: "warning", text: t(`news.gearBurns.${gear}`) };
		case "gearDecays":
			return { tone: "warning", text: t(`news.gearDecays.${gear}`) };
		case "ladderFell":
			return { tone: "warning", text: t("news.ladderFell") };
		case "wallBurns": {
			const part = WALL_PARTS[event.a];
			// Stone does not burn, so it can only be what hangs on it.
			const isHoarding = part === "wall" || part === "tower";
			const key = isHoarding
				? "news.hoardingBurns"
				: part === "palisade"
					? "news.palisadeBurns"
					: "news.gateBurns";
			return { tone: "warning", text: t(key) };
		}
		case "fireOut":
			return { tone: "success", text: t("news.fireOut") };
		case "ladderAtWall":
			return { tone: "warning", text: t("news.ladderAtWall") };
		case "ramAtWall":
			return {
				tone: "warning",
				text: t(isAtGate(event.a) ? "news.ramAtGate" : "news.ramAtWall"),
			};
		case "slingAtWall":
			return { tone: "warning", text: t("news.slingAtWall") };
		default:
			return null;
	}
}

function describeAttack(
	front: Front,
	house: string,
): { tone: Tone; text: string } {
	if (front === "field") return { tone: "info", text: t("news.fight") };
	const isCastle = front === "castle";
	return {
		tone: "warning",
		text: isCastle
			? t("news.castleAttacked")
			: t("news.underAttack", { house }),
	};
}

const lengthOf = ({ shownMs, tone }: Message) => shownMs ?? SHOWN_MS[tone];

/** Shows at most one message, the most urgent and newest. */
export class News {
	private message: Message | null = null;
	private waiting: { message: Message; since: number }[] = [];
	private lastFight = Number.NEGATIVE_INFINITY;
	/** When each repeated sentence was told. */
	private readonly told = new Map<string, number>();

	constructor(
		private readonly frontAt: FrontAt = () => "town",
		private readonly isAtGate: IsAtGate = () => false,
		private readonly foe: House = STANDARD_HOUSES.foe,
	) {}

	add(events: readonly GameEvent[], now: number): void {
		const foe = houseName(this.foe);
		for (const event of events) {
			const news = describe(event, this.frontAt, this.isAtGate, foe);
			if (!news) continue;
			if (event.kind === "underAttack" && news.tone === "info") {
				if (now - this.lastFight < FIELD_PAUSE_MS) continue;
				this.lastFight = now;
			}
			if (REPEATED.has(event.kind)) {
				const { x, y } = event;
				this.tellNowAndThen(news.tone, news.text, { place: { x, y }, now });
				continue;
			}
			this.show(
				{
					...news,
					place: PLACELESS.has(event.kind) ? null : { x: event.x, y: event.y },
					until: now + SHOWN_MS[news.tone],
					once: PLACELESS.has(event.kind),
				},
				now,
			);
		}
	}

	/** News that would come again and again, each at most once in a while. */
	tellNowAndThen(
		tone: Tone,
		text: string,
		{ place, now }: { place: Message["place"]; now: number },
	): void {
		const last = this.told.get(text) ?? Number.NEGATIVE_INFINITY;
		if (now - last < FOLK_PAUSE_MS) return;
		this.told.set(text, now);
		this.show({ tone, text, place, until: now + SHOWN_MS[tone] }, now);
	}

	/** Tells why an order was not accepted. */
	refuse(text: string, now: number): void {
		this.show(
			{ tone: "error", text, place: null, until: now + SHOWN_MS.error },
			now,
		);
	}

	hint(text: string, now: number): void {
		this.show(
			{ tone: "info", text, place: null, until: now + SHOWN_MS.info },
			now,
		);
	}

	/** Advice that waits until nothing else is shown, and comes back when pushed away unread. */
	advise(text: string, now: number): void {
		const shownMs = SHOWN_MS.warning;
		const until = now + shownMs;
		const message: Message = {
			tone: "info",
			text,
			place: null,
			until,
			shownMs,
			once: true,
		};
		const shown = this.current(now);
		if (shown && !shown.saying) this.waiting.push({ message, since: now });
		else this.message = message;
	}

	/** Lets a house speak if nothing else is shown or waits. Returns whether it did. */
	say(
		text: string,
		saying: NonNullable<Message["saying"]>,
		now: number,
	): boolean {
		if (this.current(now)) return false;
		const until = now + SHOWN_MS.warning;
		this.message = { tone: "info", text, place: null, until, saying };
		return true;
	}

	/** A warning that comes only once. */
	warn(text: string, now: number): void {
		const until = now + SHOWN_MS.warning;
		this.show({ tone: "warning", text, place: null, until, once: true }, now);
	}

	/** The same about a place, as often as it happens. */
	warnAt(text: string, place: Message["place"], now: number): void {
		const until = now + SHOWN_MS.warning;
		this.show({ tone: "warning", text, place, until }, now);
	}

	/** The same without an alarm. */
	tellAt(text: string, place: Message["place"], now: number): void {
		this.show({ tone: "info", text, place, until: now + SHOWN_MS.info }, now);
	}

	/** Tells what the interface itself notices. */
	succeedWith(text: string, place: Message["place"], now: number): void {
		const until = now + SHOWN_MS.success;
		this.show({ tone: "success", text, place, until }, now);
	}

	/** An accepted order makes the refusal before it pointless. */
	succeed(): void {
		if (this.message?.tone === "error") this.message = null;
	}

	close(): void {
		this.message = null;
	}

	/** What is shown now; a message that had to wait follows when there is room. */
	current(now: number): Message | null {
		if (this.message && now < this.message.until) return this.message;
		this.waiting = this.waiting.filter(({ since }) => now - since < WAIT_MS);
		const next = this.waiting.shift()?.message ?? null;
		this.message = next && { ...next, until: now + lengthOf(next) };
		return this.message;
	}

	private show(message: Message, now: number): void {
		const shown = this.current(now);
		if (shown && RANK[shown.tone] > RANK[message.tone]) {
			if (message.once) this.waiting.push({ message, since: now });
			return;
		}
		const isUnread =
			shown?.once && shown.until - now > lengthOf(shown) - READ_MS;
		if (isUnread) this.waiting.push({ message: shown, since: now });
		this.message = message;
	}
}
