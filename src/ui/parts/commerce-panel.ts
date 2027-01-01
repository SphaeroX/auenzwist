/** Toll at the landing, carts and the day of the market. Boards: `DeskStaple`, `DeskCart`. */
import { t } from "../../i18n";
import { type StandingBuilding, TICKS_PER_SECOND } from "../../sim/protocol";
import { cartView, routeOf, tollView } from "../commerce";
import { formatNumber } from "../format";
import type { Match } from "../match";
import { h, type VNode } from "../vdom";
import { button, fact, icon, price, value } from "./common";
import { emphasized, freightButtons, restStepper } from "./freight";

/** What merchants pay at the jetty. */
export function tollFact(match: Match, { id, kind }: StandingBuilding) {
	const commerce = match.snapshot?.commerce;
	if (kind !== "landing" || !commerce || !match.research?.knows("tollRight")) {
		return null;
	}
	const { text, note, isBad } = tollView(commerce, id);
	return fact(icon("research-toll", 40), [text], note, isBad);
}

/** The window of the market stands where carts and day would be. */
const isOpen = (match: Match) => match.overlay === "market";

/** What the market sends over land, `null` before anybody knows how. */
export function cartLine(match: Match, { id }: StandingBuilding): VNode | null {
	const { snapshot, definitions } = match;
	const { works } = definitions;
	const commerce = snapshot?.commerce;
	if (!commerce || !works || isOpen(match)) return null;
	if (!match.research?.knows("escortRight")) return null;
	const route = routeOf(commerce, id);
	const { ware, reserve } = route;
	const { cart, revenue } = cartView(snapshot, works, route);
	const seconds = commerce.carts.journeyTicks / TICKS_PER_SECOND;
	return h(
		"div",
		{ class: "ui-work-line" },
		h(
			"div",
			{ class: "ui-pick ui-pick--wares" },
			h(
				"span",
				{ class: "caption azs-dim" },
				`${t("cart.ware")} `,
				h("strong", {}, ware ? t(`good.${ware}`) : t("raft.noWare")),
			),
			freightButtons(
				t("cart.wares"),
				(one) => one === ware,
				(one) => match.loadCart(id, one === ware ? null : one, reserve),
			),
		),
		ware &&
			restStepper(t("raft.keep"), reserve, (rest) =>
				match.loadCart(id, ware, rest),
			),
		fact(
			icon("research-cart", 40),
			emphasized(cart.text),
			cart.note,
			cart.isBad,
		),
		revenue > 0 &&
			fact(
				icon("coin", 34),
				[value(`+${formatNumber(revenue)}`), ` ${t("good.coins")}`],
				t("staple.pays", { seconds }),
			),
	);
}

/** Calls the day of the market. Below stands its price or why it cannot be called. */
export function marketDayButton(match: Match): VNode | null {
	const { marketDay } = match;
	const commerce = match.snapshot?.commerce;
	if (!marketDay || !commerce || isOpen(match)) return null;
	const { price: cost, ticks } = commerce.day;
	const { block, isRunning } = marketDay;
	const name = t(isRunning ? "marketDay.running" : "marketDay.call");
	const terms = t("marketDay.terms", {
		food: cost.food,
		seconds: ticks / TICKS_PER_SECOND,
	});
	const coins = `${cost.coins} ${t("good.coins")}`;
	return h(
		"div",
		{ class: "azs-research-act" },
		button({
			label: name,
			icon: icon("trade-market"),
			blocked: block !== null,
			onClick: () => match.callMarketDay(),
			extra: {
				"aria-label": `${name}, ${block ?? `${coins}, ${terms}`}`,
				"data-market-day": true,
			},
		}),
		block
			? h(
					"span",
					{ class: `caption ${isRunning ? "azs-dim" : "azs-research-off"}` },
					block,
				)
			: h(
					"span",
					{ class: "caption azs-dim azs-research-cost" },
					price({ ...cost, food: 0 }),
					terms,
				),
	);
}
