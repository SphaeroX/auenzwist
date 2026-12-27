import { t } from "../../i18n";
import { enterSign, escapeSign } from "../../input/key-names";
import {
	type BuildingKind,
	GOODS,
	type Goods,
	type LineKind,
	METERS_PER_TILE,
	WORKS,
} from "../../sim/protocol";
import { GOOD_CURRENT } from "../../world/raft-course";
import type { LineWork } from "../line-work";
import type { Category, Match, Plan } from "../match";
import { buildBlock, costText, goodsBlock } from "../rules";
import { purposeOf } from "../trade";
import { h, type VNode } from "../vdom";
import {
	arrow,
	button,
	closeButton,
	GOOD_ICONS,
	IMAGES,
	icon,
	line,
	picture,
	price,
} from "./common";

const CATEGORIES: Record<
	LineKind | Exclude<BuildingKind, "castle">,
	Exclude<Category, "all">
> = {
	way: "supply",
	house: "supply",
	woodcutter: "supply",
	fisher: "supply",
	garden: "supply",
	dairy: "supply",
	grainField: "supply",
	mill: "supply",
	bakery: "supply",
	well: "supply",
	quarry: "craft",
	ironMine: "craft",
	flaxField: "craft",
	weaver: "craft",
	smithy: "craft",
	storehouse: "trade",
	market: "trade",
	landing: "trade",
	tavern: "trade",
	green: "trade",
	barracks: "defence",
	tower: "defence",
};
const ORDER = Object.keys(CATEGORIES) as (keyof typeof CATEGORIES)[];
const FILTERS: Category[] = ["all", "supply", "craft", "trade", "defence"];

export function buildBand(match: Match): VNode {
	const { zone, category } = match;
	const kinds = match.definitions.works
		? ORDER
		: ORDER.filter((kind) => !(WORKS as readonly string[]).includes(kind));
	const isShown = (kind: (typeof ORDER)[number]) =>
		category === "all" || category === CATEGORIES[kind];
	return h(
		"section",
		{ class: "azs-game-band", "aria-label": t("build.open") },
		h(
			"div",
			{ class: "az-build", "data-open": "true" },
			h(
				"div",
				{ class: "az-build-panel" },
				h(
					"div",
					{
						class: "az-build-cats",
						role: "group",
						"aria-label": t("build.category"),
					},
					FILTERS.map((filter) =>
						h(
							"button",
							{
								type: "button",
								class: "az-build-cat label",
								"aria-pressed": String(category === filter),
								onClick: () => {
									match.category = filter;
								},
							},
							t(`build.category.${filter}`),
						),
					),
				),
				h(
					"ul",
					{
						class: "az-build-tiles ui-tiles",
						"data-few": category !== "all",
						onWheel: rollSideways,
						style: `--n:${kinds.filter(isShown).length}`,
					},
					kinds.map((kind) =>
						h(
							"li",
							{ key: kind, hidden: !isShown(kind) },
							kind === "way"
								? lineTile(match, kind)
								: tile(match, match.definition(kind)),
						),
					),
				),
				turner(-1),
				turner(1),
				closeButton(t("build.close"), () => match.act("closeBuild")),
			),
		),
		zone.type === "preview" && placing(match, zone.building),
		match.line && laying(match, match.line),
	);
}

/** An ordinary mouse wheel only turns up and down, the row only lies sideways. */
function rollSideways(event: Event): void {
	const { currentTarget: row, deltaX, deltaY, deltaMode } = event as WheelEvent;
	if (!(row instanceof HTMLElement) || Math.abs(deltaX) > Math.abs(deltaY)) {
		return;
	}
	if (row.scrollWidth <= row.clientWidth) return;
	event.preventDefault();
	row.scrollLeft += deltaY * (deltaMode === 0 ? 1 : 30);
}

/** Turns the row by most of its width. Keys do not need it: the row follows the focus. */
function turner(direction: -1 | 1): VNode {
	const side = direction < 0 ? "before" : "after";
	return h(
		"button",
		{
			type: "button",
			class: "ui-turner",
			"data-side": side,
			tabindex: -1,
			"aria-hidden": "true",
			title: t(`build.${side}`),
			onClick: (event) => {
				const panel = (event.currentTarget as HTMLElement).parentElement;
				const row = panel?.querySelector(".ui-tiles");
				row?.scrollBy({ left: direction * row.clientWidth * 0.8 });
			},
		},
		arrow(),
	);
}

/** Tells the style sheet on which sides the row goes on. */
export function markTurners(root: Element): void {
	const row = root.querySelector(".ui-tiles");
	if (!row) return;
	const { scrollLeft, scrollWidth, clientWidth } = row;
	row.toggleAttribute("data-before", scrollLeft > 1);
	const left = scrollWidth - clientWidth - scrollLeft;
	row.toggleAttribute("data-after", left > 1);
}

function tile(match: Match, building: Plan): VNode {
	const { kind, cost } = building;
	const { player, zone } = match;
	const block = player && buildBlock(building, player);
	const name = t(`building.${kind}.name`);
	const words = [
		t("build.tile", { name, cost: costText(cost) }),
		match.describeBuilding(kind),
	];
	const purpose = purposeOf(kind)?.replace(/\.$/, "");
	const tip = [words[1], purpose, block].filter(Boolean).join(". ");
	if (block) words.push(block);
	return h(
		"button",
		{
			type: "button",
			class: "az-build-tile",
			"data-kind": kind,
			title: tip,
			"aria-label": words.join(". "),
			"aria-pressed": String(zone.type === "preview" && zone.building === kind),
			"aria-disabled": block ? "true" : null,
			"data-state": block ? "poor" : null,
			"data-wanted": match.wantedBuildings.includes(kind) || null,
			onClick: () => match.chooseBuilding(kind),
		},
		h("span", { class: "az-build-art" }, picture(`buildings/${kind}.jpg`)),
		h("span", { class: "az-build-name name" }, name),
		h(
			"span",
			{ class: "az-build-cost caption" },
			price(cost, 16, player?.goods),
		),
	);
}

/** Tiles of a piece whose price stands on the tile. */
const PIECE = 5;

function lineTile(match: Match, line: LineKind): VNode {
	const { player, ways } = match;
	const name = t(`line.${line}.name`);
	const one = ways?.pricePerTile ?? NOTHING;
	const cost = { ...one };
	for (const good of GOODS) cost[good] *= PIECE;
	const block = player && goodsBlock(player.goods, one);
	const meters = PIECE * METERS_PER_TILE;
	const words = [
		t("line.tile", { name, cost: costText(cost), meters }),
		// The sentences are joined with full stops below.
		t(`line.${line}.advice`).replace(/\.$/, ""),
	];
	if (block) words.push(block);
	return h(
		"button",
		{
			type: "button",
			class: "az-build-tile",
			"data-kind": line,
			title: words.slice(1).join(". "),
			"aria-label": words.join(". "),
			"aria-pressed": String(match.line?.line === line),
			"aria-disabled": block ? "true" : null,
			"data-state": block ? "poor" : null,
			onClick: () => match.chooseLine(line),
		},
		h("span", { class: "az-build-art" }, picture(`buildings/${line}.jpg`)),
		h("span", { class: "az-build-name name" }, name),
		h(
			"span",
			{ class: "az-build-cost caption" },
			price(cost, 16, player?.goods),
			h("span", { class: "ui-per" }, t("line.per", { meters })),
		),
	);
}

const NOTHING: Goods = { wood: 0, stone: 0, iron: 0, food: 0, coins: 0 };

/** The band while a line is laid. Boards: `DeskWay`, `LineMarks`. */
function laying(match: Match, work: LineWork): VNode {
	const { plan, block, praise, meters } = work;
	const name = t(`line.${work.line}.name`);
	const one = match.ways?.pricePerTile ?? plan?.cost ?? NOTHING;
	const asked = GOODS.filter((good) => one[good] > 0);
	const cost = asked
		.map((good) => `${plan?.cost[good] ?? 0} ${t(`good.${good}`)}`)
		.join(", ");
	return h(
		"div",
		{
			class: "azs-game-place",
			role: "group",
			"aria-label": t("build.place", { name }),
		},
		h(
			"div",
			{ class: "azs-game-place__head" },
			h("span", { class: "title-sm" }, name),
			h(
				"span",
				{ class: "azs-game-preis label" },
				t("line.length", { meters, cost }),
				...asked.map((good) => icon(GOOD_ICONS[good], 22)),
			),
		),
		status(
			block ?? praise,
			plan === null || block === null ? "success" : "error",
		),
		h(
			"div",
			{ class: "azs-game-place__row" },
			button({
				label: t("line.switch"),
				icon: icon("move"),
				key: match.keys.sign("rotatePreview"),
				onClick: () => match.act("rotatePreview"),
			}),
			button({
				label: t("line.done"),
				key: escapeSign(),
				onClick: () => match.act("cancel"),
			}),
		),
		confirm(match, name, block !== null),
	);
}

/** Kept, because the browser asks again for a picture that nobody holds. */
const placeSigns: HTMLImageElement[] = [];

/** Both signs of a place alternate quickly: a first loading would be broken off half way. */
export function fetchPlaceSigns(): void {
	if (placeSigns.length === 0) fetchSigns("success", "error");
}

/** Signs of houses and food that a click would call for the first time. */
export function fetchFolkSigns(): void {
	fetchSigns("warning", "folk-water", "folk-house", "folk-company");
}

function fetchSigns(...names: string[]): void {
	for (const name of names) {
		const sign = new Image();
		sign.src = `${IMAGES}/icons/${name}.svg`;
		placeSigns.push(sign);
	}
}

type Verdict = "success" | "warning" | "error";

/** One sentence about the place, with a sign besides the colour. */
function status(text: string, verdict: Verdict): VNode {
	const isBad = verdict === "error";
	return h(
		"p",
		{ class: "azs-game-ok body", role: "status" },
		icon(verdict),
		h("span", { class: isBad ? "azs-line-bad" : null }, text),
	);
}

function confirm(match: Match, name: string, blocked: boolean): VNode {
	return button({
		label: t("build.confirm", { name }),
		icon: line("hammer"),
		key: enterSign(),
		kind: "main",
		className: "az-btn--block",
		blocked,
		onClick: () => match.act("confirm"),
	});
}

/** What a good place is good for. That a way is lost there only comes second. */
function praiseOf(match: Match, kind: BuildingKind): [string, Verdict] {
	const isOnWay = match.isPreviewOnWay;
	const houses = match.housesInReach;
	if (kind === "well" && houses) {
		const { all, dry: amount } = houses;
		if (all === 0) return [t("build.dryWell"), "warning"];
		if (amount === 0) return [t("build.wetWell"), "warning"];
		const one = isOnWay ? "build.wellOverWayOne" : "build.goodWellOne";
		const several = isOnWay ? "build.wellOverWay" : "build.goodWell";
		const text = amount === 1 ? t(one) : t(several, { amount });
		return [text, "success"];
	}
	if (kind === "green" && match.ownBuildings.some((own) => own.kind === kind)) {
		const words = isOnWay ? "build.secondGreenOverWay" : "build.secondGreen";
		return [t(words), "success"];
	}
	if (kind === "landing") return praiseOfLanding(match.raftRun);
	if (kind === "market" && !isOnWay) {
		return match.ownBuildings.some((own) => own.kind === kind)
			? [t("build.secondMarket"), "warning"]
			: [t("build.goodMarket"), "success"];
	}
	return [t(isOnWay ? "build.overWay" : "build.good"), "success"];
}

/** It may stand at any shore, but not every water leads somewhere. */
function praiseOfLanding(run: number | null): [string, Verdict] {
	if (run === 0) return [t("build.lakeSale"), "success"];
	return run !== null && run >= GOOD_CURRENT
		? [t("build.goodCurrent"), "success"]
		: [t("build.noCurrent"), "warning"];
}

function placing(match: Match, kind: BuildingKind): VNode {
	const name = t(`building.${kind}.name`);
	const block = match.previewBlock;
	const isKnown = match.zone.type === "preview" && match.zone.reason !== null;
	const isBlocked = isKnown && block !== null;
	const praise = praiseOf(match, kind);
	return h(
		"div",
		{
			class: "azs-game-place",
			role: "group",
			"aria-label": t("build.place", { name }),
		},
		h(
			"div",
			{ class: "azs-game-place__head" },
			h("span", { class: "title-sm" }, name),
			h(
				"span",
				{ class: "azs-game-preis label" },
				price(match.definition(kind).cost, 22),
			),
		),
		isBlocked
			? status(block, "error")
			: isKnown
				? status(...praise)
				: status(t("build.checking"), "success"),
		h(
			"div",
			{ class: "azs-game-place__row" },
			button({
				label: t("build.rotate"),
				icon: icon("rotate"),
				key: match.keys.sign("rotatePreview"),
				onClick: () => match.act("rotatePreview"),
			}),
			button({
				label: t("build.cancel"),
				key: escapeSign(),
				onClick: () => match.act("cancel"),
			}),
		),
		confirm(match, name, block !== null),
	);
}
