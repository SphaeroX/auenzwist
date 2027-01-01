import { t } from "../../i18n";
import { enterSign, escapeSign } from "../../input/key-names";
import {
	GOODS,
	type Goods,
	METERS_PER_TILE,
	type StandingKind,
	WORKS,
} from "../../sim/protocol";
import { GOOD_CURRENT } from "../../world/raft-course";
import type { LineWork, ShownLine } from "../line-work";
import type { Category, Match, Plan, SettingPart } from "../match";
import { costText, goodsInWords, goodsList } from "../rules";
import { purposeOf } from "../trade";
import { h, type VNode } from "../vdom";
import type { SetPart } from "../walls";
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
import { WALL_PICTURES } from "./wall-panel";

const CATEGORIES: Record<
	| ShownLine
	| "gate"
	| "postern"
	| "wallTower"
	| Exclude<StandingKind, "castle" | "camp">,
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
	scriptorium: "craft",
	storehouse: "trade",
	market: "trade",
	landing: "trade",
	tavern: "trade",
	green: "trade",
	palisade: "defence",
	wall: "defence",
	gate: "defence",
	postern: "defence",
	moat: "defence",
	outwall: "defence",
	wallTower: "defence",
	barracks: "defence",
	tower: "defence",
};
type Tile = keyof typeof CATEGORIES;
const ORDER = Object.keys(CATEGORIES) as Tile[];
const WALL_TILES: readonly Tile[] = ["palisade", "wall", "gate", "wallTower"];
const FILTERS: Category[] = ["all", "supply", "craft", "trade", "defence"];

export function buildBand(match: Match): VNode {
	const { zone, category } = match;
	const kinds = ORDER.filter((kind) =>
		kind === "postern"
			? match.walls && match.siege
			: kind === "moat" || kind === "outwall"
				? match.research?.knows(kind)
				: WALL_TILES.includes(kind)
					? match.walls
					: kind === "scriptorium"
						? match.research !== null
						: match.definitions.works ||
							!(WORKS as readonly string[]).includes(kind),
	);
	const isShown = (kind: Tile) =>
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
					match.exchange !== null && exchangeSwitch(match, match.exchange),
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
						h("li", { key: kind, hidden: !isShown(kind) }, tileOf(match, kind)),
					),
				),
				turner(-1),
				turner(1),
				closeButton(t("build.close"), () => match.act("closeBuild")),
			),
		),
		zone.type === "preview" && placing(match, zone.building),
		zone.type === "wallPart" && setting(match, zone),
		match.line && laying(match, match.line),
	);
}

/** Coins for missing goods, for everything that is built. Board: `DeskWard`. */
function exchangeSwitch(match: Match, isOn: boolean): VNode {
	return h(
		"button",
		{
			type: "button",
			class: "azs-research-swap label",
			"aria-pressed": String(isOn),
			onClick: () => void match.toggleExchange(),
		},
		h(
			"span",
			{ class: "azs-switch__track" },
			h("span", { class: "azs-switch__knob" }),
		),
		h("span", {}, t("exchange.switch")),
	);
}

/** What the preview costs in coins instead of goods. */
export function surcharge({ surcharge: swap }: Match): VNode | null {
	if (!swap) return null;
	const { coins, instead } = swap;
	const goods = goodsInWords(instead);
	return h(
		"p",
		{ class: "azs-research-plus label", role: "status" },
		icon("coin", 22),
		h(
			"span",
			{},
			t(coins === 1 ? "exchange.one" : "exchange.plus", {
				coins,
				goods,
			}),
		),
	);
}

function tileOf(match: Match, kind: Tile): VNode {
	switch (kind) {
		case "way":
		case "palisade":
		case "wall":
		case "moat":
		case "outwall":
			return lineTile(match, kind);
		case "gate":
			return partTile(match, "gate");
		case "postern":
			return partTile(match, "postern");
		case "wallTower":
			return partTile(match, "tower");
		default:
			return tile(match, match.definition(kind));
	}
}

const rowBeside = (event: Event) =>
	(event.currentTarget as Element).parentElement?.querySelector(".ui-tiles");

/** An ordinary mouse wheel only turns up and down, the row only lies sideways. */
function rollSideways(event: Event): void {
	const { deltaX, deltaY, deltaMode } = event as WheelEvent;
	// The buttons at its ends lie on the row, so the wheel has to work there as well.
	const row = rowBeside(event);
	if (!row || Math.abs(deltaX) > Math.abs(deltaY)) {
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
			onWheel: rollSideways,
			onClick: (event) => {
				const row = rowBeside(event);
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
	if (match.studyBlock(kind)) return lockedTile(match, building);
	const block = match.costBlock(cost);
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
			price(cost, 16, block ? player?.goods : undefined),
		),
	);
}

/** Stays in sight, so that everybody learns what the research is good for. */
function lockedTile(match: Match, { kind, cost }: Plan): VNode {
	const name = t(`building.${kind}.name`);
	const words = t("build.tile", { name, cost: costText(cost) });
	const why = match.studyBlock(kind)?.replace(/\.$/, "") ?? "";
	return h(
		"button",
		{
			type: "button",
			class: "az-build-tile",
			"data-kind": kind,
			title: why,
			"aria-label": `${words}, ${why.charAt(0).toLowerCase()}${why.slice(1)}`,
			"aria-pressed": "false",
			"aria-disabled": "true",
			"data-state": "locked",
			onClick: () => match.chooseBuilding(kind),
		},
		h("span", { class: "az-build-art" }, picture(`buildings/${kind}.jpg`)),
		h(
			"svg",
			{
				class: "az-build-lock",
				viewBox: "0 0 24 24",
				"aria-hidden": "true",
			},
			h("path", { d: "M7.500 11V7.500a4.500 4.500 0 0 1 9 0V11" }),
			h("path", {
				d: "M4.500 10.500H19.500V17Q19.500 21.500 12 22Q4.500 21.500 4.500 17Z",
			}),
			h("path", { d: "M12 14v4" }),
		),
		h("span", { class: "az-build-name name" }, name),
		h("span", { class: "az-build-cost caption" }, why),
	);
}

/** Tiles of a piece whose price stands on the tile. */
const PIECE = 5;

function lineTile(match: Match, line: ShownLine): VNode {
	const { player } = match;
	const name = t(`line.${line}.name`);
	const one = match.linePrice(line) ?? NOTHING;
	const cost = { ...one };
	for (const good of GOODS) cost[good] *= PIECE;
	const block = match.costBlock(one);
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
			price(cost, 16, block ? player?.goods : undefined),
			h("span", { class: "ui-per" }, t("line.per", { meters })),
		),
	);
}

/** Gate, postern or tower. One tile for both gates: the wall below decides which it becomes. */
function partTile(match: Match, part: SetPart): VNode {
	const { player, walls, zone } = match;
	const parts = walls?.parts;
	const isGate = part === "gate";
	const name = t(`wall.${part}.name`);
	const cost =
		match.partCost(part, isGate ? "palisadeGate" : "tower") ?? NOTHING;
	const prices = isGate
		? t("wall.gate.prices", {
				palisade: goodsInWords(cost),
				wall: goodsInWords(parts?.gate.cost ?? NOTHING),
			})
		: costText(cost);
	const block = match.partPriceBlock(part);
	const words = [
		t("build.tile", { name, cost: prices }),
		match.wallAdvice(part).replace(/\.$/, ""),
	];
	if (block) words.push(block);
	return h(
		"button",
		{
			type: "button",
			class: "az-build-tile",
			"data-kind": part === "tower" ? "wallTower" : part,
			title: words.slice(1).join(". "),
			"aria-label": words.join(". "),
			"aria-pressed": String(zone.type === "wallPart" && zone.part === part),
			"aria-disabled": block ? "true" : null,
			"data-state": block ? "poor" : null,
			onClick: () => match.chooseWallPart(part),
		},
		h(
			"span",
			{ class: "az-build-art" },
			picture(`buildings/${WALL_PICTURES[part]}.jpg`),
		),
		h("span", { class: "az-build-name name" }, name),
		h(
			"span",
			{ class: "az-build-cost caption" },
			isGate && h("span", { class: "azs-wall-from" }, `${t("wall.from")} `),
			price(cost, 16, block ? player?.goods : undefined),
		),
	);
}

/** The band while a gate or tower looks for its place. Boards: `DeskWallGate`, `DeskWallTower`. */
function setting(match: Match, { part, reason }: SettingPart): VNode {
	const becomes = match.setting ?? "gate";
	const isPostern = part === "postern";
	const name = t(`wall.${isPostern ? part : becomes}.name`);
	const block = match.previewBlock;
	const news = match.settingNews;
	const cost = goodsList(match.partCost(part, becomes) ?? NOTHING);
	const praise = match.isSettingOnCorner ? "corner" : "tower";
	const fits = part === "tower" ? praise : part;
	return h(
		"div",
		{
			class: `azs-game-place${match.surcharge ? " azs-research-place" : ""}`,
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
				...cost.flatMap(({ good, amount }) => [
					h("span", {}, `${amount} ${t(`good.${good}`)}`),
					icon(GOOD_ICONS[good], 22),
				]),
			),
		),
		surcharge(match),
		reason !== null && block !== null
			? status(block, "error")
			: status(news ?? block ?? t(`wall.fits.${fits}`), "success"),
		h(
			"div",
			{ class: "azs-game-place__row" },
			button({
				label: t("line.done"),
				key: escapeSign(),
				className: "azs-wall-only",
				onClick: () => match.act("cancel"),
			}),
		),
		confirm(
			match,
			part === "tower" ? t("wall.tower.short") : name,
			!!(block ?? news),
		),
	);
}

const NOTHING: Goods = { wood: 0, stone: 0, iron: 0, food: 0, coins: 0 };

/** Stands for a number that is still being reckoned. */
const UNKNOWN = "…";

/** The band while a line is laid. Boards: `DeskWay`, `LineMarks`. */
function laying(match: Match, work: LineWork): VNode {
	const { plan, block, praise, isCurrent } = work;
	const name = t(`line.${work.line}.name`);
	const one = match.linePrice(work.line) ?? plan?.cost ?? NOTHING;
	const asked = GOODS.filter((good) => one[good] > 0);
	// Until the answer length and price are those of the line before: better none.
	const meters = isCurrent ? work.meters : UNKNOWN;
	const cost = asked
		.map((good) => {
			const amount = isCurrent ? (plan?.cost[good] ?? 0) : UNKNOWN;
			return `${amount} ${t(`good.${good}`)}`;
		})
		.join(", ");
	return h(
		"div",
		{
			class: `azs-game-place${match.surcharge ? " azs-research-place" : ""}`,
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
		surcharge(match),
		status(
			block ?? praise,
			plan !== null && block !== null
				? "error"
				: work.isWarned
					? "warning"
					: "success",
			work.isWarned,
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
		confirm(match, name, block !== null || !isCurrent),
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
function status(text: string, verdict: Verdict, isLoud = false): VNode {
	const isBad = verdict === "error";
	return h(
		"p",
		{ class: "azs-game-ok body", role: "status" },
		icon(verdict),
		h(
			"span",
			{ class: isBad ? "azs-line-bad" : isLoud ? "azs-wall-warn" : null },
			text,
		),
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
function praiseOf(match: Match, kind: StandingKind): [string, Verdict] {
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

function placing(match: Match, kind: StandingKind): VNode {
	const name = t(`building.${kind}.name`);
	const block = match.previewBlock;
	const isKnown = match.zone.type === "preview" && match.zone.reason !== null;
	const isBlocked = isKnown && block !== null;
	const praise = praiseOf(match, kind);
	return h(
		"div",
		{
			class: `azs-game-place${match.surcharge ? " azs-research-place" : ""}`,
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
		surcharge(match),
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
