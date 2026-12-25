import { t } from "../../i18n";
import { enterSign, escapeSign } from "../../input/key-names";
import type { BuildingDefinition, BuildingKind } from "../../sim/protocol";
import type { Category, Match } from "../match";
import { buildBlock, costText } from "../rules";
import { h, type VNode } from "../vdom";
import { button, closeButton, icon, picture, price } from "./common";

const CATEGORIES: Record<
	Exclude<BuildingKind, "castle">,
	Exclude<Category, "all">
> = {
	house: "supply",
	woodcutter: "supply",
	fisher: "supply",
	garden: "supply",
	quarry: "craft",
	ironMine: "craft",
	storehouse: "trade",
	tavern: "trade",
	barracks: "defence",
	tower: "defence",
};
const ORDER = Object.keys(CATEGORIES) as (keyof typeof CATEGORIES)[];
const FILTERS: Category[] = ["all", "supply", "craft", "trade", "defence"];

export function buildBand(match: Match): VNode {
	const { zone } = match;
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
					FILTERS.map((category) =>
						h(
							"button",
							{
								type: "button",
								class: "az-build-cat label",
								"aria-pressed": String(match.category === category),
								onClick: () => {
									match.category = category;
								},
							},
							t(`build.category.${category}`),
						),
					),
				),
				h(
					"ul",
					{ class: "az-build-tiles ui-tiles" },
					ORDER.map((kind) => {
						const shown =
							match.category === "all" || match.category === CATEGORIES[kind];
						return h(
							"li",
							{ key: kind, hidden: !shown },
							tile(match, match.definition(kind)),
						);
					}),
				),
				closeButton(t("build.close"), () => match.act("closeBuild")),
			),
		),
		zone.type === "preview" && placing(match, zone.building),
	);
}

function tile(match: Match, building: BuildingDefinition): VNode {
	const { kind, cost } = building;
	const { player, zone } = match;
	const block = player && buildBlock(building, player);
	const name = t(`building.${kind}.name`);
	const words = [
		t("build.tile", { name, cost: costText(cost) }),
		match.describeBuilding(kind),
	];
	if (block) words.push(block);
	return h(
		"button",
		{
			type: "button",
			class: "az-build-tile",
			"data-kind": kind,
			title: words.slice(1).join(". "),
			"aria-label": words.join(". "),
			"aria-pressed": String(zone.type === "preview" && zone.building === kind),
			"aria-disabled": block ? "true" : null,
			"data-state": block ? "poor" : null,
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

function placing(match: Match, kind: BuildingKind): VNode {
	const name = t(`building.${kind}.name`);
	const block = match.previewBlock;
	const isKnown = match.zone.type === "preview" && match.zone.reason !== null;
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
		h(
			"p",
			{ class: "azs-game-ok body", role: "status" },
			icon(isKnown && block ? "error" : "success"),
			h("span", {}, isKnown ? (block ?? t("build.good")) : t("build.checking")),
		),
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
		button({
			label: t("build.confirm"),
			key: enterSign(),
			kind: "main",
			className: "az-btn--block",
			blocked: block !== null,
			onClick: () => match.act("confirm"),
		}),
	);
}
