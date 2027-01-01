/**
 * What a squad can do in a siege: tiles for gear and throws, the preview, and the device it
 * serves. Boards: `DeskSiegeTiles`, `DeskSiegeBuild`, `DeskSiegePitch`, `DeskSiegeRam`.
 */
import { t } from "../../i18n";
import { enterSign, escapeSign } from "../../input/key-names";
import {
	GEAR,
	type GearKind,
	type GearState,
	METERS_PER_TILE,
	type SquadState,
	THROWN,
	type ThrownKind,
	TICKS_PER_SECOND,
} from "../../sim/protocol";
import { formatSeconds } from "../format";
import type { Match } from "../match";
import { costText, goodsInWords } from "../rules";
import { type AimKind, isThrow, type SiegeAim, type SiegeWork } from "../siege";
import { h, type VNode } from "../vdom";
import { isGate, rulesOf } from "../walls";
import { bar } from "./bar";
import {
	button,
	closeButton,
	icon,
	line,
	nameField,
	picture,
	price,
} from "./common";

const ICONS = {
	ladder: "siege-ladder",
	ram: "siege-ram",
	sling: "siege-sling",
	shelter: "siege-roof",
	pitch: "siege-pitch",
	bees: "siege-bees",
	stones: "siege-stones",
	douse: "welt-geloescht",
} as const;

/** What helps against a device, as signs. The words are `siege.*.against`. */
const AGAINST: Readonly<Record<GearKind, readonly string[]>> = {
	ladder: ["siege-push"],
	ram: ["siege-stones", "siege-pitch", "siege-sally"],
	sling: ["siege-sally", "welt-reiter"],
	shelter: ["siege-pitch", "siege-stones", "siege-sling"],
};
const LOCK = "welt-schloss";
/** Men for whom building times are told. */
const TEN = 10;

const inSeconds = (ticks: number) => Math.round(ticks / TICKS_PER_SECOND);

/** The words of all throws and devices that name an amount. */
function amounts({ rules }: SiegeWork) {
	return {
		pitch: inSeconds(rules.pitch.ticks),
		bees: inSeconds(rules.bees.ticks),
		douse: inSeconds(rules.douseTicks),
		around: rules.douseMeters,
		stones: inSeconds(rules.stones.ticks),
		harm: rules.stones.harm,
	};
}

// ---------- The open panel ----------

interface TileOptions {
	name: string;
	sign: string;
	/** Below the name: the price, or that it costs nothing. */
	cost: VNode;
	costWords: string;
	/** Second line while nothing is in the way. */
	below: VNode;
	block: string | null;
	/** A shorter reason for the tile itself. */
	short?: string;
	does: string;
	facts: [string, string][];
	against?: string;
	pressed?: boolean;
	isThrown?: boolean;
	onClick(): void;
}

/** A tile that explains itself, like those of the barracks. */
function tile(options: TileOptions): VNode {
	const { name, block, does, against } = options;
	const reason = block?.replace(/\.$/, "") ?? "";
	const words = [`${name}, ${options.costWords}.`, does];
	if (against) words.push(t("siege.helps", { against }));
	if (block) words.push(t("training.blocked", { reason }));
	return h(
		"span",
		{ class: "az-tooltip-host" },
		h(
			"button",
			{
				type: "button",
				class: `az-btn az-btn--secondary azs-war-troop${options.isThrown ? " azs-siege-throw" : ""}`,
				"aria-label": words.join(" "),
				"aria-pressed":
					options.pressed === undefined ? null : String(options.pressed),
				"aria-disabled": block ? "true" : null,
				onClick: options.onClick,
			},
			h(
				"span",
				{ class: "azs-war-troop__top" },
				icon(options.sign, 34),
				h(
					"span",
					{ class: "azs-lines" },
					h("span", { class: "label" }, name),
					options.cost,
				),
			),
			block
				? h(
						"span",
						{ class: "azs-war-why caption" },
						icon(LOCK, 20),
						h("span", {}, options.short ?? reason),
					)
				: options.below,
		),
		h(
			"span",
			{ class: "az-tooltip azs-war-tip", role: "tooltip" },
			h("span", { class: "az-tooltip__title title-sm" }, name),
			h("span", { class: "body" }, does),
			block &&
				h(
					"span",
					{ class: "az-tooltip__reason body" },
					icon("error", 22),
					h("span", {}, block),
				),
			options.facts.length > 0 &&
				h(
					"dl",
					{ class: "azs-war-dl" },
					options.facts.flatMap(([title, text]) => [
						h("dt", { class: "caption" }, title),
						h("dd", { class: "label" }, text),
					]),
				),
		),
	);
}

const caption = (text: string) =>
	h("span", { class: "azs-war-vs caption" }, h("span", {}, text));
const free = () => h("span", { class: "caption azs-dim" }, t("siege.free"));

function gearTile(match: Match, siege: SiegeWork, kind: GearKind): VNode {
	const cost = siege.costOf(kind);
	const { crewMin: least, crewMost: most } = siege.rules;
	const against = t(`siege.${kind}.against`);
	return tile({
		name: t(`siege.${kind}.name`),
		sign: ICONS[kind],
		cost: price(cost, 18, match.player?.goods),
		costWords: costText(cost),
		below: h(
			"span",
			{ class: "azs-war-vs caption" },
			h("span", {}, t("training.weakShort")),
			AGAINST[kind].map((sign) => icon(sign, 22)),
		),
		block: siege.priceBlock(kind),
		does: t(`siege.${kind}.does`),
		facts: [
			[t("siege.crew"), t("siege.crew.amount", { least, most })],
			[
				t("siege.time"),
				t("siege.time.amount", { seconds: siege.secondsOf(kind), men: TEN }),
			],
			[t("siege.against"), against],
		],
		against,
		onClick: () => siege.choose(kind),
	});
}

function throwTile(match: Match, siege: SiegeWork, kind: ThrownKind): VNode {
	const cost = siege.costOf(kind);
	const [lead] = siege.able;
	const meters = lead ? siege.reachOf(lead.id) : siege.rules.throwMeters;
	const seconds = inSeconds(siege.rules[kind].ticks);
	return tile({
		name: t(`siege.${kind}.short`),
		sign: ICONS[kind],
		cost: price(cost, 18, match.player?.goods),
		costWords: costText(cost),
		below: caption(t("siege.throw.reach", { meters, seconds })),
		block: siege.priceBlock(kind),
		does: t(`siege.${kind}.does`),
		facts: [],
		isThrown: true,
		onClick: () => siege.choose(kind),
	});
}

function stonesTile(siege: SiegeWork): VNode {
	const { dropsStones: isOn } = siege;
	const { stones, harm } = amounts(siege);
	return tile({
		name: t("siege.stones.name"),
		sign: ICONS.stones,
		cost: free(),
		costWords: t("siege.free"),
		below: caption(
			isOn ? t("siege.stones.on", { seconds: stones }) : t("siege.stones.off"),
		),
		block: null,
		does: t("siege.stones.does", { men: siege.rules.stones.men, harm }),
		facts: [],
		pressed: isOn,
		isThrown: true,
		onClick: () => siege.toggleStones(),
	});
}

function douseTile(siege: SiegeWork): VNode {
	const { douse: seconds, around: meters } = amounts(siege);
	return tile({
		name: t("siege.douse"),
		sign: ICONS.douse,
		cost: free(),
		costWords: t("siege.free"),
		below: caption(t("siege.douse.amount", { meters, seconds })),
		block: siege.burns ? null : t("reason.nothingBurns"),
		short: t("siege.douse.none"),
		does: t("siege.douse.does"),
		facts: [],
		isThrown: true,
		onClick: () => siege.douse(),
	});
}

export function siegePanel(match: Match, siege: SiegeWork): VNode {
	const isBuilder = siege.able.some(({ kind }) => kind === "sapper");
	return h(
		"section",
		{
			class: "azs-game-tafel azs-siege-tafel ui-strength",
			"aria-label": t("siege.title"),
		},
		siege.droppers.length > 0 &&
			h("div", { class: "azs-siege-row" }, stonesTile(siege)),
		isBuilder &&
			h(
				"div",
				{ class: "azs-siege-row" },
				GEAR.map((kind) => gearTile(match, siege, kind)),
			),
		h(
			"div",
			{ class: "azs-siege-row" },
			THROWN.map((kind) => throwTile(match, siege, kind)),
			douseTile(siege),
		),
		closeButton(t("siege.close"), () => match.act("rotatePreview"), false),
	);
}

/** Opens the panel; it stands beside "Zusammenlegen" and on the panel of gear. */
export function siegeButton(match: Match): VNode | null {
	const { siege } = match;
	if (!siege || siege.able.length === 0) return null;
	return button({
		label: t("siege.title"),
		key: match.keys.sign("rotatePreview"),
		expanded: siege.isOpen,
		onClick: () => match.act("rotatePreview"),
	});
}

// ---------- The preview ----------

const thingName = (kind: AimKind) => t(`siege.${kind}.name`);

export function aimPanel(
	match: Match,
	siege: SiegeWork,
	{ kind, reason }: SiegeAim,
): VNode {
	const { block } = siege;
	const isThrown = isThrow(kind);
	const isBad = reason !== null && block !== null;
	const name = thingName(kind);
	const fine = t(isThrown ? "siege.inReach" : "siege.freePlace");
	const note = isThrown
		? t(`siege.${kind}.note`, amounts(siege))
		: t("siege.ready", { seconds: siege.secondsOf(kind), men: TEN });
	const other = isThrown ? (kind === "pitch" ? "bees" : "pitch") : null;
	return h(
		"section",
		{
			class: "azs-game-tafel azs-siege-aim ui-strength",
			"aria-label": t("siege.preview", { name }),
		},
		h(
			"div",
			{ class: "azs-siege-name" },
			isThrown
				? icon(ICONS[kind], 56)
				: h(
						"span",
						{ class: "azs-game-bild" },
						picture(`buildings/${kind}.jpg`),
					),
			h(
				"span",
				{ class: "azs-lines" },
				h("span", { class: "title-sm" }, name),
				h("span", { class: "label" }, goodsInWords(siege.costOf(kind))),
			),
		),
		h(
			"div",
			{ class: "azs-lines azs-siege-say" },
			h(
				"p",
				{ class: "azs-game-ok body", role: "status" },
				icon(isBad ? "error" : "success"),
				h("span", { class: isBad ? "azs-line-bad" : null }, block ?? fine),
			),
			h("span", { class: "caption azs-dim" }, note),
		),
		h(
			"div",
			{ class: "azs-row azs-end" },
			button({
				label: other ? thingName(other) : t("siege.other"),
				key: match.keys.sign("rotatePreview"),
				onClick: () => match.act("rotatePreview"),
			}),
			button({
				label: t("build.cancel"),
				key: escapeSign(),
				onClick: () => match.act("cancel"),
			}),
			button({
				label: isThrown ? t("siege.throw") : t("build.confirm", { name }),
				...(!isThrown && { icon: line("hammer") }),
				key: enterSign(),
				kind: "main",
				blocked: block !== null,
				onClick: () => match.act("confirm"),
			}),
		),
	);
}

// ---------- A chosen device ----------

interface Work {
	text: string;
	note: string;
	share?: number;
	isBad?: boolean;
}

/** What goes on with a device, the most urgent thing first. */
function workOf(match: Match, siege: SiegeWork, gear: GearState): Work {
	const { rules } = siege;
	const { kind, crew, work, burnTicks } = gear;
	const time = (ticks: number) => formatSeconds(ticks / TICKS_PER_SECOND);
	if (burnTicks > 0) {
		return {
			text: t("siege.burns", { time: time(burnTicks) }),
			note: t("siege.burns.note", { seconds: inSeconds(rules.douseTicks) }),
			isBad: true,
		};
	}
	if (gear.workLeft > 0) {
		const { work: all } = rules.gear[kind];
		const share = 1 - gear.workLeft / all;
		if (gear.isStung) {
			return {
				text: t("siege.site.stung"),
				note: t("siege.site.stung.note"),
				share,
				isBad: true,
			};
		}
		const { campaign, research } = match.snapshot ?? {};
		const isHelped = research?.known.has("masterArmourer");
		const hands = (isHelped && campaign?.hands.get(gear.id)) || crew;
		if (hands === 0) {
			return {
				text: t("siege.site.waits"),
				note: t("siege.site.waits.note"),
				share,
			};
		}
		return {
			text: t("siege.site", { time: time(gear.workLeft / hands) }),
			note:
				isHelped && campaign
					? t("siege.site.helpers", { men: hands, most: campaign.mostHands })
					: t("siege.site.men", { men: hands }),
			share,
		};
	}
	if (gear.isStanding) {
		return {
			text: t(gear.climbers === 1 ? "siege.ladder.upOne" : "siege.ladder.up", {
				men: gear.climbers,
			}),
			note: t("siege.ladder.pace", { seconds: inSeconds(rules.climbTicks) }),
		};
	}
	if (gear.squad === null) {
		return {
			text: t("siege.decays", { time: time(gear.decaysInTicks) }),
			note: t("siege.decays.note"),
			share: gear.decaysInTicks / rules.decayTicks,
			isBad: true,
		};
	}
	if (gear.isStung) {
		return {
			text: t("siege.stung"),
			note: t("siege.stung.note"),
			isBad: true,
		};
	}
	const isServed = crew >= rules.crewMin;
	const men = match.squad(gear.squad)?.figures ?? crew;
	if (men < rules.crewMin || (gear.goal !== null && crew > 0 && !isServed)) {
		return {
			text: t("siege.stands", { men: Math.min(men, crew) }),
			note: t("reason.tooFewMen"),
			isBad: true,
		};
	}
	if (kind === "shelter") {
		return { text: t("siege.shelter.moves"), note: t("siege.shelter.weak") };
	}
	if (kind === "ladder" && work > 0) {
		return {
			text: t("siege.ladder.raised"),
			note: t("siege.ladder.raised.note", {
				seconds: inSeconds(rules.raiseTicks),
			}),
			share: work / rules.raiseTicks,
		};
	}
	const wall = gear.goal === null ? undefined : match.wallPiece(gear.goal);
	if (kind === "ram" && wall && work > 0) {
		const blows = Math.ceil(wall.hp / rules.ram.hit);
		const seconds = Math.round(
			rules.ram.work /
				Math.max(1, Math.min(crew, rules.crewMost)) /
				TICKS_PER_SECOND,
		);
		const most = match.walls ? rulesOf(match.walls, wall).hp : wall.hp;
		return {
			text: t(isGate(wall.part) ? "siege.ram.gate" : "siege.ram.wall"),
			note:
				blows === 1
					? t("siege.ram.lastBlow")
					: t("siege.ram.blows", { blows, seconds }),
			share: wall.hp / most,
		};
	}
	if (kind === "sling" && work > 0) {
		return {
			text: t("siege.sling.next", { time: time(rules.slingTicks - work) }),
			note: t("siege.sling.reach", {
				near: rules.slingNearMeters,
				far: rules.slingFarMeters,
				harm: rules.slingHit,
			}),
			share: work / rules.slingTicks,
		};
	}
	const isCarried = match.squad(gear.squad)?.order === "move";
	// A sling also aims at squads and gear, the others only at walls.
	const hasGoal = kind === "sling" ? gear.goal !== null : wall !== undefined;
	return {
		text: t(isCarried ? "siege.carried" : "siege.waits"),
		note: t(hasGoal ? "siege.onTheWay" : `siege.${kind}.hint`),
	};
}

function crewWords(siege: SiegeWork, gear: GearState): string {
	const { kind, crew } = gear;
	if (gear.isStanding) return t("siege.ladder.stands");
	if (gear.squad === null) return t("siege.nobody");
	if (gear.workLeft > 0) return t("siege.isSite");
	if (kind === "shelter") return t("siege.shelter.covers", { men: crew });
	return t("siege.serve", { men: Math.min(crew, siege.rules.crewMost) });
}

/** The device that the chosen squad serves, or one that nobody serves. */
export function gearPanel(
	match: Match,
	siege: SiegeWork,
	gear: GearState,
): VNode {
	const { kind, hp } = gear;
	const name = thingName(kind);
	const { hp: max } = siege.rules.gear[kind];
	const share = hp / max;
	// The same steps as for walls: above two thirds nothing is seen.
	const stage =
		share > 2 / 3 ? "intact" : share > 1 / 3 ? "damaged" : "brittle";
	const strength = t("wall.hp", { hp, max });
	const { text, note, share: done, isBad } = workOf(match, siege, gear);
	const isManned = gear.squad !== null;
	return h(
		"section",
		{
			class: "azs-game-tafel azs-siege-gear ui-strength",
			"aria-label": name,
		},
		nameField({
			label: t("building.explain", { name }),
			picture: `buildings/${kind}.jpg`,
			lines: [
				h("span", { class: "title-sm" }, name),
				h("span", { class: "body azs-dim" }, crewWords(siege, gear)),
			],
			onExplain: (x, y) => match.explainGear(kind, x, y),
		}),
		h(
			"div",
			{ class: "azs-game-fact azs-wall-hp" },
			h(
				"span",
				{ class: "azs-lines" },
				h(
					"span",
					{
						class: "label",
						"data-stage": ["intact", "damaged", "brittle"].indexOf(stage),
					},
					t(`wall.stage.${stage}`),
				),
				bar(share, strength),
				h("span", { class: "caption azs-dim" }, strength),
			),
		),
		h(
			"div",
			{ class: "azs-game-fact azs-siege-work" },
			h(
				"span",
				{ class: "azs-lines" },
				h("span", { class: "label", "data-bad": isBad ? "true" : null }, text),
				done !== undefined && bar(done, text),
				h("span", { class: "caption azs-dim" }, note),
			),
		),
		h(
			"div",
			{ class: "azs-row azs-end" },
			isManned &&
				gear.burnTicks > 0 &&
				button({
					label: t("siege.douse"),
					icon: icon(ICONS.douse),
					kind: "main",
					onClick: () => siege.douseGear(gear),
				}),
			isManned &&
				button({
					label: t("siege.leave"),
					onClick: () => siege.leaveGear(gear),
				}),
			isManned
				? siegeButton(match)
				: closeButton(t("deselect"), () => match.act("cancel")),
		),
	);
}

// ---------- In the panel of the squad ----------

/** What the squad does against a siege, in place of its formation. */
export function siegeWork(match: Match): (VNode | false)[] | null {
	const { siege } = match;
	if (!siege) return null;
	const time = (ticks: number) => formatSeconds(ticks / TICKS_PER_SECOND);
	const label = (text: string) => h("span", { class: "label" }, text);
	const dim = (text: string) => h("span", { class: "caption azs-dim" }, text);
	const { doused, pushed, target } = siege;
	if (doused) {
		const { douseTicks: all, douseMeters: meters } = siege.rules;
		const text = t("siege.dousing", { time: time(all - doused.ticks) });
		return [
			label(text),
			bar(doused.ticks / all, text),
			dim(t("siege.dousing.note", { meters })),
		];
	}
	if (pushed && pushed.men > 0) {
		const { ladder, men } = pushed;
		const left = Math.max(0, ladder.pushLimit - ladder.push);
		const text = t("siege.pushing", { time: time(left / men) });
		const foes = ladder.climbers;
		return [
			label(text),
			bar(Math.min(1, ladder.push / ladder.pushLimit), text),
			dim(
				t(foes === 1 ? "siege.pushing.noteOne" : "siege.pushing.note", {
					men,
					foes,
				}),
			),
		];
	}
	if (pushed) {
		return [label(t("siege.push.far")), dim(t("siege.push.farNote"))];
	}
	if (target) {
		return [
			label(t(`siege.attack.${target.kind}`)),
			dim(
				t("wall.hp", {
					hp: target.hp,
					max: siege.rules.gear[target.kind].hp,
				}),
			),
		];
	}
	return null;
}

export interface SiegeNote {
	sign: string;
	text: string;
	tone?: "good" | "warn";
}

/** What matters in a siege right now, above the panels. */
export function siegeNotes(match: Match, squads: SquadState[]): SiegeNote[] {
	const { siege } = match;
	if (!siege?.state) return [];
	const { rules, aim, state } = siege;
	const notes: SiegeNote[] = [];
	const { harm, stones } = amounts(siege);
	if (aim && isThrow(aim.kind) && siege.isThrownFromWall) {
		const { throwMeters: near, crownMeters: more } = rules;
		notes.push({
			sign: "war-height",
			text: t("siege.fromWall", { far: near + more, near }),
			tone: "good",
		});
	}
	const { kindles } = siege;
	if (kindles) {
		const key = kindles === "gate" ? "ownGate" : "ownPalisade";
		notes.push({
			sign: "welt-brand",
			text: t(`siege.pitch.${key}`),
			tone: "warn",
		});
	}
	if (aim) return notes;
	const gear = siege.served;
	const isUp = squads.some(({ id }) => match.isOnWall(id));
	if (gear && gear.burnTicks > 0) {
		notes.push({ sign: "welt-brand", text: t("siege.burning"), tone: "warn" });
	} else if (gear && gear.workLeft === 0) {
		const isRoof = gear.kind === "shelter";
		const warns = gear.kind === "ladder" || gear.kind === "ram";
		const sign = {
			ladder: "siege-push",
			ram: "siege-stones",
			sling: "info",
			shelter: isUp ? "siege-roof" : "wall-cover",
		}[gear.kind];
		notes.push({
			sign,
			text:
				isRoof && isUp ? t("siege.roofOnWall") : t(`siege.${gear.kind}.note`),
			...(isRoof ? { tone: "good" } : warns ? { tone: "warn" } : {}),
		});
	}
	const isStinging = state.swarms.some(
		({ x, y, ticksLeft }) =>
			ticksLeft > 0 &&
			squads.some(
				(squad) =>
					Math.hypot(squad.x - x, squad.y - y) * METERS_PER_TILE <=
					rules.throwMeters + rules.crownMeters,
			),
	);
	if (isStinging) {
		notes.push({ sign: "siege-bees", text: t("siege.stinging") });
	}
	if (siege.pushed) {
		notes.push({
			sign: "siege-push",
			text: t("siege.push.self"),
			tone: "good",
		});
	}
	if (siege.dropsStones) {
		notes.push({
			sign: "siege-stones",
			text: t("siege.stones.note", { harm, seconds: stones }),
			tone: "good",
		});
	}
	return notes;
}

/** How to give orders in the present state, or `null` if nothing of a siege goes on. */
export function siegeHint(match: Match): string | null {
	const { siege } = match;
	if (!siege?.state) return null;
	const { aim, served: gear } = siege;
	if (aim)
		return t(isThrow(aim.kind) ? "siege.hint.throw" : "siege.hint.build");
	if (gear && gear.workLeft > 0 && !siege.isOpen) return t("siege.hint.site");
	if (gear && gear.workLeft === 0 && !gear.isStanding) {
		return t(`siege.${gear.kind}.order`);
	}
	if (siege.isOpen) {
		return siege.burns && !siege.able.some(({ kind }) => kind === "sapper")
			? t("siege.hint.douse")
			: t(
					siege.able.some(({ kind }) => kind === "sapper")
						? "siege.hint.gear"
						: "siege.hint.throwing",
				);
	}
	if (siege.burns) return t("siege.hint.douse");
	const isNear = siege.state.gear.some(
		({ owner, x, y }) =>
			owner !== 0 &&
			siege.able.some((squad) => Math.hypot(squad.x - x, squad.y - y) < 15),
	);
	return isNear ? t("siege.hint.attack") : null;
}
