import { t } from "../../i18n";
import { ARMY } from "../guide";
import type { Match } from "../match";
import { h, type VNode } from "../vdom";

export function guidePanel(match: Match): VNode | null {
	const { guide } = match;
	const topic = guide?.topic;
	if (!guide || !topic) return null;
	return h(
		"section",
		{ class: "azs-game-tafel ui-guide", "aria-live": "polite" },
		h(
			"p",
			{ class: "caption azs-dim" },
			guide.isAdvice
				? t("guide.advice")
				: t("guide.title", { step: guide.step, total: guide.total }),
		),
		h("h2", { class: "title-sm" }, t(`guide.${topic}.title`)),
		h(
			"p",
			{ class: "body" },
			t(`guide.${topic}.text`, { squads: guide.squads, army: ARMY }),
		),
		h(
			"button",
			{
				type: "button",
				class: "azs-menu-link label",
				onClick: () => {
					match.guide = null;
				},
			},
			t("guide.skip"),
		),
	);
}
