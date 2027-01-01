import { t } from "../../i18n";
import {
	type Advance,
	type FieldCraft,
	FORMATIONS,
	type Formation,
	HOME_REACH_TILES,
	METERS_PER_TILE,
	RUN_UP_TILES,
	type SquadState,
	TICKS_PER_SECOND,
	UNITS_PER_TILE,
} from "../../sim/protocol";
import { isInCamp } from "../camp";
import { ringBeforeFoe } from "../campaign";
import { isHired } from "../commerce";
import type { Match } from "../match";
import { isThin, refillPrice } from "../reinforce";
import { formationBlock, moraleLevel } from "../rules";
import { difference, effectsOf } from "../troops";
import { h, type VNode } from "../vdom";
import { rulesOf } from "../walls";
import { bar, percent } from "./bar";
import { keepOrder, outworkOrder } from "./bastion-panel";
import { campOrder, squadAimPanel } from "./camp-panel";
import {
	button,
	closeButton,
	crest,
	icon,
	keySign,
	price,
	tool,
	warning,
	withTip,
} from "./common";
import {
	aimPanel,
	gearPanel,
	siegeButton,
	siegeHint,
	siegeNotes,
	siegePanel,
	siegeWork,
} from "./siege-panel";
import { TROOP_ICONS } from "./training-panel";

/** A squad that has stopped this near to the wall of its castle still counts as at home. */
const ALARM_TILES = 12;

const FORMATION_ICONS = {
	line: "line",
	wedge: "wedge",
	shieldWall: "shieldwall",
} as const;

export function squadPanel(match: Match, squads: SquadState[]): VNode {
	const isLost = squads.every(({ id }) => match.isFleeing(id));
	const fleeing = t("reason.fleeing");
	const setsSpears =
		!isLost &&
		knows(match, "spearWall") &&
		squads.some(({ kind }) => kind === "spearman");
	return h(
		"div",
		{ class: "azs-game-stack" },
		!match.overlay && notes(match, squads),
		match.overlay === "groups" && groupChoice(match),
		upper(match, squads),
		h(
			"section",
			{
				class: "azs-game-tafel azs-game-tafel--trupp",
				"aria-label": nameOf(squads),
			},
			summary(match, squads),
			formations(match, squads),
			h(
				"div",
				{ class: "azs-row azs-end" },
				withTip(
					tool({
						label: t("squad.hold"),
						icon: icon("hold", 30),
						key: match.keys.sign("toggleHold"),
						pressed: match.isHolding,
						blocked: isLost,
						onClick: () => match.act("toggleHold"),
					}),
					t("squad.hold"),
					isLost ? fleeing : t("squad.holdHint"),
					...(setsSpears ? [t("squad.holdHint.spears")] : []),
				),
				withTip(
					tool({
						label: t("squad.retreat"),
						icon: icon("retreat", 30),
						key: match.keys.sign("retreat"),
						blocked: isLost,
						onClick: () => match.act("retreat"),
					}),
					t("squad.retreat"),
					isLost
						? fleeing
						: t(
								hasCamp(match) ? "squad.retreatHint.camp" : "squad.retreatHint",
							),
				),
				tool({
					label: t("several"),
					icon: icon("several", 30),
					key: match.keys.sign("toggleSeveral"),
					pressed: match.several,
					onClick: () => match.act("toggleSeveral"),
				}),
				tool({
					label: t("squad.group"),
					icon: icon("group", 30),
					expanded: match.overlay === "groups",
					onClick: () => match.toggleOverlay("groups"),
					extra: { "data-opens": "groups" },
				}),
				closeButton(t("deselect"), () => match.chooseSquads([])),
			),
		),
	);
}

/** The siege takes the place of the strength while it is open or gear is served. */
function upper(match: Match, squads: SquadState[]): VNode {
	const { siege } = match;
	const site = squadAimPanel(match);
	if (site) return site;
	if (siege?.aim) return aimPanel(match, siege, siege.aim);
	if (siege?.isOpen && siege.able.length > 0) return siegePanel(match, siege);
	const gear = siege?.served;
	if (siege && gear) return gearPanel(match, siege, gear);
	return strength(match, squads);
}

/** What matters most right now; in peace how to give orders. */
function notes(match: Match, squads: SquadState[]): VNode {
	const war = match.definitions.war;
	const states = squads.flatMap(
		({ id }) => match.snapshot?.war?.squads.get(id) ?? [],
	);
	const more = (war?.heightPercent ?? 100) - 100;
	const list: VNode[] = [];
	const note = (sign: string, text: string, tone?: string, turned = false) =>
		h(
			"p",
			{
				class: "azs-game-hint azs-war-note label",
				"data-tone": tone,
				role: "status",
			},
			icon(sign, 26, turned ? "azs-war-low" : undefined),
			h("span", {}, text),
		);
	const count = squads.filter(({ id }) => match.isFleeing(id)).length;
	if (count > 0) {
		const all = squads.length;
		let text = t("reason.fleeing");
		if (count < all) {
			text =
				count === 1
					? t("squad.flight.one", { all })
					: t("squad.flight.some", { count, all });
		}
		list.push(note("war-flee", text, "warn"));
	}
	const isOnWall = squads.some(({ id }) => match.isOnWall(id));
	if (war && (isOnWall || states.some(({ isHigher }) => isHigher))) {
		const text = t("squad.higher", { amount: more });
		list.push(note("war-height", text, "good"));
	}
	if (isOnWall) list.push(note("wall-cover", t("squad.cover"), "good"));
	if (states.some(({ isLower }) => isLower)) {
		const text = t("squad.lower", { amount: more });
		list.push(note("war-height", text, "warn", true));
	}
	if (states.some(({ isArmed }) => isArmed)) {
		list.push(note("weapons", t("squad.armed")));
	}
	list.push(...craftNotes(match, squads, note));
	const outcome = squads.length > 1 ? match.mergeOutcome : null;
	if (outcome) {
		const { squads: count, men: figures, most: max } = outcome;
		const text =
			count === 1
				? t("squad.merged", { figures, max })
				: t("squad.mergedMany", { count, figures });
		list.push(note("war-rally", text));
	}
	const ring = ringBeforeFoe(match.snapshot, squads);
	if (ring) {
		const tone = ring.isClosed ? "good" : undefined;
		list.push(note("game-einschliessung", ring.text, tone));
	}
	if (match.placing) list.length = 0;
	if (match.camp?.aim || match.outwork?.aim) {
		const text = t(match.camp?.aim ? "camp.hint" : "outwork.hint");
		return h(
			"div",
			{ class: "azs-war-notes" },
			h("p", { class: "azs-game-hint label" }, text),
		);
	}
	for (const { sign, text, tone } of siegeNotes(match, squads)) {
		list.push(note(sign, text, tone));
	}
	const ofSiege = match.several ? null : siegeHint(match);
	if (ofSiege) {
		list.unshift(h("p", { class: "azs-game-hint label" }, ofSiege));
	} else if (list.length === 0 || match.several) {
		const isSapper = squads.every(({ kind }) => kind === "sapper");
		const work = match.hasDamagedWall
			? "squad.hint.mendWall"
			: "squad.hint.sapper";
		const hint = isSapper && war ? work : "squad.hint";
		const climbs =
			hint === "squad.hint" &&
			match.hasOwnCrown &&
			squads.some(({ kind }) => kind !== "mountedKnight");
		const text = match.several
			? t("several.hint")
			: [t(hint), climbs && t("squad.hint.climb")].filter(Boolean).join(" ");
		list.unshift(h("p", { class: "azs-game-hint label" }, text));
	}
	return h("div", { class: "azs-war-notes" }, list);
}

const knows = (match: Match, advance: Advance): boolean =>
	match.snapshot?.research?.known.has(advance) ?? false;

/** Set spears, and of the riders those that have come farthest. */
function craftNotes(
	match: Match,
	squads: SquadState[],
	note: (sign: string, text: string, tone?: string) => VNode,
): VNode[] {
	const all = squads.flatMap(
		({ id }) => match.snapshot?.fieldCraft?.get(id) ?? [],
	);
	const valuesOf = (state: FieldCraft["state"]) =>
		all.filter((one) => one.state === state).map(({ value }) => value);
	const list: VNode[] = [];
	if (valuesOf("spears").length > 0) {
		list.push(note("game-spiesswall", t("squad.spearsSet"), "good"));
	}
	const [charges, runUps] = [valuesOf("charge"), valuesOf("runUp")];
	if (charges.length > 0) {
		const seconds = Math.ceil(Math.max(...charges) / TICKS_PER_SECOND);
		const text = t("squad.charge", { seconds });
		list.push(note("game-lanzenangriff", text, "good"));
	} else if (runUps.length > 0) {
		const tiles = Math.min(...runUps) / UNITS_PER_TILE;
		const meters = Math.ceil(tiles * METERS_PER_TILE);
		const text =
			meters > 0 ? t("squad.runUp", { meters }) : t("squad.runUp.done");
		list.push(note("game-lanzenangriff", text));
	}
	return list;
}

/** Its troop, or the number of squads and men. */
export function nameOf(squads: SquadState[]): string {
	const [first] = squads;
	if (!first) return "";
	if (squads.length === 1) return t(`troop.${first.kind}.name`);
	const figures = squads.reduce((sum, squad) => sum + squad.figures, 0);
	return t("squad.several", { count: squads.length, figures });
}

function summary(match: Match, squads: SquadState[]): VNode {
	const [first] = squads;
	const able = squads.filter(({ id }) => !match.isFleeing(id));
	const flees = able.length === 0;
	// Those that flee have their own line above the panel.
	const morale = Math.min(...(flees ? squads : able).map((one) => one.morale));
	const level = flees ? "flees" : moraleLevel(morale);
	const kinds = new Set(squads.map(({ kind }) => kind));
	return h(
		"div",
		{ class: "azs-game-name" },
		crest(match.houses.own),
		h(
			"span",
			{ class: "azs-lines" },
			h("span", { class: "title-sm" }, nameOf(squads)),
			squads.length === 1 &&
				first &&
				h(
					"span",
					{ class: "label" },
					t("squad.men", { figures: first.figures, max: first.maxFigures }),
				),
			squads.length > 1 &&
				first &&
				kinds.size === 1 &&
				h("span", { class: "label" }, t(`troop.${first.kind}.name`)),
			h(
				"span",
				{ class: "body", "data-flees": flees ? "true" : null },
				t("squad.morale", {
					amount: morale,
					level: t(`squad.morale.${level}`),
				}),
			),
		),
	);
}

/** Filling up, merging and dismissing, with price and progress. */
function strength(match: Match, squads: SquadState[]): VNode {
	const action = (
		control: VNode,
		title: string,
		hint: string,
		block: string | null,
	) => withTip(control, title, hint, ...(block ? [block] : []));
	return h(
		"section",
		{
			class: "azs-game-tafel ui-strength azs-war-strength",
			"aria-label": t("squad.strength"),
		},
		h(
			"div",
			{ class: "azs-row azs-end" },
			// At the edge of the screen, away from where the mouse chooses squads.
			action(
				button({
					label: t("dismiss.confirm"),
					key: match.keys.sign("askDismiss"),
					blocked: match.dismissBlock !== null,
					onClick: () => match.act("askDismiss"),
				}),
				t("dismiss.confirm"),
				t("dismiss.hint"),
				match.dismissBlock,
			),
			action(
				button({
					label: t("squad.refill"),
					key: match.keys.sign("toggleRefill"),
					pressed: match.isRefilling,
					blocked: match.refillBlock !== null,
					onClick: () => match.act("toggleRefill"),
				}),
				t("squad.refill"),
				t("squad.refillHint"),
				match.refillBlock,
			),
			action(
				button({
					label: t("squad.merge"),
					key: match.keys.sign("merge"),
					blocked: match.mergeBlock !== null,
					onClick: () => match.act("merge"),
				}),
				t("squad.merge"),
				t("squad.mergeHint"),
				match.mergeBlock,
			),
			siegeButton(match),
		),
		h(
			"div",
			{ class: "azs-lines azs-war-lines" },
			...(flightLines(match, squads) ?? strengthLines(match, squads)),
		),
		inSiege(match) ?? work(match, squads) ?? effect(match, squads),
		studied(match),
	);
}

/** What the squad may do because somebody has studied it, in a row of its own. */
function studied(match: Match): VNode | null {
	const orders = [
		...campOrder(match),
		...outworkOrder(match),
		...keepOrder(match),
	];
	return orders.length > 0
		? h("div", { class: "azs-research-orders" }, ...orders)
		: null;
}

const lines = (...children: (VNode | false)[]) =>
	h("div", { class: "azs-lines azs-war-lines azs-war-form" }, ...children);
const dim = (text: string) => h("span", { class: "caption azs-dim" }, text);

/** What it does against ladders, fire and gear. */
function inSiege(match: Match): VNode | null {
	const parts = siegeWork(match);
	return parts && lines(...parts);
}

/** Whether squads may fall back to a camp. */
const hasCamp = (match: Match): boolean =>
	match.snapshot?.campaign?.camp?.isShelter ?? false;

/** Where the simulation no longer lets a squad leave the field: `is_safe` in `war.rs`. */
function refugeOf(match: Match, squad: SquadState): "home" | "camp" | null {
	const { campaign } = match.snapshot ?? {};
	const camp = match.building(campaign?.camp?.id ?? -1);
	if (isInCamp(campaign, camp, squad)) return "camp";
	const { order, x, y } = squad;
	const reach = order === "retreat" ? HOME_REACH_TILES : ALARM_TILES;
	return match.distanceToCastle(x, y) <= reach ? "home" : null;
}

/** If nobody else is chosen: morale of the first squad that flees, and when it obeys again. */
function flightLines(match: Match, squads: SquadState[]): VNode[] | null {
	const squad = squads.every(({ id }) => match.isFleeing(id)) && squads[0];
	const goal = match.definitions.war?.rallyMorale;
	if (!squad || goal === undefined) return null;
	const text = t("squad.flight.morale", { amount: squad.morale });
	const refuge = refugeOf(match, squad);
	return [
		h("span", { class: "label" }, text),
		bar(squad.morale / 100, text, goal / 100),
		dim(
			refuge
				? t(`squad.flight.${refuge}`)
				: t(hasCamp(match) ? "squad.flight.goalOrCamp" : "squad.flight.goal", {
						amount: goal,
					}),
		),
	];
}

/** What sappers do, or what becomes of a squad without a way home. */
function work(match: Match, squads: SquadState[]): VNode | null {
	const { war } = match.definitions;
	if (!war) return null;
	const [first] = squads;
	if (first && squads.every(({ id }) => match.isFleeing(id))) {
		if (refugeOf(match, first)) {
			const text = t("squad.flight.obeys", { amount: war.rallyMorale });
			return lines(h("span", { class: "label" }, text));
		}
		const seconds = Math.round(war.lostAfterTicks / TICKS_PER_SECOND);
		return lines(
			h("span", { class: "label" }, t("squad.flight.blocked")),
			dim(t("squad.flight.wait", { seconds })),
			dim(t("squad.flight.lost")),
		);
	}
	const { mendedWall: wall, walls } = match;
	if (wall && walls) {
		const name = t(`wall.${match.nameOfPart(wall)}.name`);
		const text = t("squad.mends", { name });
		const { cost, hp } = rulesOf(walls, wall);
		const good = t(cost.stone > 0 ? "good.stone" : "good.wood");
		const amount = walls.rules.mendPerGood;
		return lines(
			h("span", { class: "label" }, text),
			bar(wall.hp / hp, text),
			dim(t("squad.mendWallPrice", { good, amount })),
		);
	}
	const place = match.workplace;
	if (!place) return null;
	const name = t(`building.${place.kind}.name`);
	const isSite = place.progress < 1;
	const text = t(isSite ? "squad.helps" : "squad.mends", { name });
	return lines(
		h("span", { class: "label" }, text),
		bar(isSite ? place.progress : place.hp / place.maxHp, text),
		dim(
			isSite
				? t("squad.helpSpeed")
				: t("squad.mendPrice", { amount: war.mendPerWood }),
		),
	);
}

/** What the crown gives, in place of the formation: there is no room for one. */
function onWall(match: Match, squads: SquadState[]): VNode | null {
	const { walls } = match;
	if (!walls || !squads.every(({ id }) => match.isOnWall(id))) return null;
	const { reachMeters, menPerPiece: men } = walls.rules;
	const near = match.bowMeters;
	return lines(
		h("span", { class: "label" }, t("squad.onWall")),
		squads.some(({ kind }) => kind === "archer") &&
			h(
				"span",
				{ class: "caption", "data-sign": 1 },
				t("squad.onWall.range", { far: near + reachMeters, near }),
			),
		dim(t("squad.onWall.room", { men })),
	);
}

/** Use and price of the chosen formation, always in sight. */
function effect(match: Match, squads: SquadState[]): VNode | null {
	const top = onWall(match, squads);
	if (top) return top;
	const formation = squads[0]?.formation;
	const values = formation && match.definitions.war?.formations[formation];
	const isSame = squads.every((squad) => squad.formation === formation);
	if (!values || !isSame) return null;
	if (formation === "line") {
		return lines(
			h("span", { class: "label" }, t("squad.effect.line")),
			dim(t("squad.effect.none")),
		);
	}
	const amounts = {
		speed: difference(values.speed),
		attack: difference(values.attack),
		close: difference(values.closeHarm),
		arrows: difference(values.arrowHarm),
	};
	const name = t(`squad.formation.${formation}`);
	return lines(
		h("span", { class: "label" }, t("squad.effect.other", { name })),
		h(
			"span",
			{ class: "caption", "data-sign": 1 },
			t(`squad.effect.gain.${formation}`, amounts),
		),
		h(
			"span",
			{ class: "caption", "data-sign": -1 },
			t(`squad.effect.price.${formation}`, amounts),
		),
	);
}

function strengthLines(match: Match, squads: SquadState[]): VNode[] {
	const missing = squads.reduce(
		(sum, { figures, maxFigures }) => sum + maxFigures - figures,
		0,
	);
	if (missing === 0) {
		return [h("span", { class: "label" }, t("squad.complete"))];
	}
	const men =
		missing === 1
			? t("squad.missingOne")
			: t("squad.missing", { amount: missing });
	const { commerce } = match.snapshot ?? {};
	const thin = squads.filter(
		(squad) => isThin(squad) && !isHired(commerce, squad.id),
	);
	if (thin.length === 0) {
		return [h("span", { class: "label" }, men), dim(t("squad.hired"))];
	}
	const cost = refillPrice(thin, match.troops);
	const lines = [
		h(
			"span",
			{ class: "label" },
			men,
			h("span", { class: "caption" }, price(cost, 18, match.player?.goods)),
		),
	];
	const refills = squads.flatMap(({ refill }) => refill ?? []);
	const coming = refills.filter(({ waitsFor }) => waitsFor === null);
	const waitsFor = refills[0]?.waitsFor;
	if (coming.length > 0) {
		const progress = Math.max(...coming.map((refill) => refill.progress));
		const text = t("squad.nextMan", { amount: percent(progress) });
		lines.push(
			bar(progress, text),
			h("span", { class: "caption azs-dim" }, text),
		);
	} else if (squads.length > 1 && match.mergeBlock === null) {
		lines.push(dim(t("squad.mergePrice")));
	} else if (waitsFor && waitsFor !== "ok") {
		lines.push(warning(t("squad.waits", { reason: t(`reason.${waitsFor}`) })));
	}
	return lines;
}

function formations(match: Match, squads: SquadState[]): VNode {
	const sign = match.keys.sign("nextFormation");
	return h(
		"div",
		{
			class: "azs-game-form",
			role: "group",
			"aria-label": sign
				? t("squad.formation.byKey", { key: sign.label })
				: t("squad.formation"),
		},
		h(
			"div",
			{ class: "azs-join ui-join" },
			FORMATIONS.map((formation) => formationTool(match, squads, formation)),
		),
		sign && keySign(sign.label),
	);
}

/** A button that explains itself with every value of the formation. */
function formationTool(
	match: Match,
	squads: SquadState[],
	formation: Formation,
): VNode {
	const name = t(`squad.formation.${formation}`);
	const isLost = squads.every(({ id }) => match.isFleeing(id));
	const reasons = squads.map(({ id, kind }) =>
		match.isOnWall(id)
			? t("reason.noRoomForFormation")
			: formationBlock(kind, formation),
	);
	const reason = isLost
		? t("reason.fleeing")
		: reasons.includes(null)
			? null
			: (reasons[0] ?? null);
	const breaksThrough =
		formation === "wedge" &&
		knows(match, "lanceCharge") &&
		squads.some(({ kind }) => kind === "mountedKnight");
	const { war } = match.definitions;
	const effects = war
		? effectsOf(formation, war.formations[formation], war.wedgeOnShieldsPercent)
		: [];
	return h(
		"span",
		{ class: "az-tooltip-host" },
		tool({
			label: name,
			icon: icon(FORMATION_ICONS[formation], 30),
			pressed: squads.some((squad) => squad.formation === formation),
			blocked: reason !== null,
			onClick: () => match.setFormation(formation),
		}),
		h(
			"span",
			{ class: "az-tooltip azs-war-tip", role: "tooltip" },
			h("span", { class: "az-tooltip__title title-sm" }, name),
			reason
				? h(
						"span",
						{ class: "az-tooltip__reason body" },
						icon("error", 22),
						h("span", {}, reason),
					)
				: h("span", { class: "body" }, t(`squad.formation.${formation}Hint`)),
			!reason &&
				breaksThrough &&
				h(
					"span",
					{ class: "body" },
					t("squad.formation.wedgeHint.lances", {
						meters: RUN_UP_TILES * METERS_PER_TILE,
					}),
				),
			!reason &&
				effects.length > 0 &&
				h(
					"span",
					{ class: "azs-war-effect" },
					effects.flatMap(({ name: what, amount, sign: helps }) => [
						h("span", { class: "body" }, `${what} `),
						h("span", { class: "label", "data-sign": helps }, `${amount} `),
					]),
				),
		),
	);
}

/** Name of a remembered group: its troop, or the number of squads. */
export function groupName(match: Match, index: number): string | null {
	const squads = (match.groups[index] ?? [])
		.map((id) => match.squad(id))
		.filter((squad) => squad !== undefined);
	return squads.length > 0 ? nameOf(squads) : null;
}

/** Lies over the panel, so that nothing below moves. */
function groupChoice(match: Match): VNode {
	const slots = ([1, 2, 3] as const).map((number) => groupSlot(match, number));
	const isFresh = match.groups.every((group) => group.length === 0);
	const signs = ([1, 2, 3] as const).flatMap(
		(number) => match.keys.sign(`group${number}`) ?? [],
	);
	return h(
		"section",
		{
			class: "azs-game-tafel azs-set-choice",
			role: "dialog",
			"aria-labelledby": "group-title",
			"aria-describedby": "group-text",
			"data-overlay": true,
		},
		h(
			"header",
			{},
			h("h2", { class: "title-sm", id: "group-title" }, t("group.save")),
			h(
				"p",
				{ class: "body azs-dim", id: "group-text" },
				t(isFresh && signs.length > 0 ? "group.saveFirst" : "group.saveHint"),
			),
			signs.length > 0 &&
				h(
					"span",
					{ class: "azs-set-keys caption azs-dim" },
					keySign(t("key.shift")),
					"+",
					signs.map(({ label }) => keySign(label)),
				),
		),
		h("div", { class: "azs-set-slots" }, slots),
		closeButton(t("group.close"), () => match.toggleOverlay("groups")),
	);
}

function groupSlot(match: Match, number: 1 | 2 | 3): VNode {
	const ids = match.groups[number - 1] ?? [];
	const squads = ids.flatMap((id) => match.squad(id) ?? []);
	const [first] = squads;
	const count = squads.length;
	const isChosen =
		count === match.squads.length &&
		ids.every((id) => match.squads.includes(id));
	const figures = squads.reduce((sum, squad) => sum + squad.figures, 0);
	const plain = t("men", { figures });
	const men = isChosen ? t("group.chosen", { men: plain }) : plain;
	const name =
		first && count === 1
			? t(`troop.${first.kind}.name`)
			: t("group.squads", { count });
	return h(
		"button",
		{
			type: "button",
			class: "az-btn az-btn--secondary azs-set-slot",
			"aria-label": first
				? t("group.saveAs", { number, name, men })
				: t("group.saveAsFree", { number }),
			"data-overlay-focus": number === 1,
			onClick: () => match.act(`saveGroup${number}`),
		},
		h("span", { class: "azs-set-num value" }, String(number)),
		first && icon(count > 1 ? "several" : TROOP_ICONS[first.kind], 32),
		h(
			"span",
			{ class: "azs-lines" },
			h(
				"span",
				{ class: first ? "label" : "label azs-dim" },
				first ? name : t("group.empty"),
			),
			first && h("span", { class: "caption azs-dim" }, men),
		),
	);
}
