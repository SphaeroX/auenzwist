import { t } from "../../i18n";
import type { KeyId } from "../../input/keys";
import { ARMY } from "../guide";
import type { Match } from "../match";
import { h, type VNode } from "../vdom";

export function guidePanel(match: Match): VNode | null {
	const { guide } = match;
	const topic = guide?.topic;
	if (!guide || !topic) return null;
	const words =
		topic === "scriptorium" && guide.hasIronMine ? "scriptoriumNow" : topic;
	const key = (id: KeyId) => {
		const sign = match.keys.sign(id);
		return sign ? ` (${sign.label})` : "";
	};
	return h(
		"section",
		{ class: "azs-game-tafel ui-guide", "aria-live": "polite" },
		h(
			"p",
			{ class: "caption azs-dim" },
			guide.isAdvice
				? t(
						topic === "scriptorium" || topic === "smithcraft"
							? "guide.research"
							: "guide.advice",
					)
				: t("guide.title", { step: guide.step, total: guide.total }),
		),
		h(
			"h2",
			{ class: "title-sm" },
			t(`guide.${words}.title`, { house: match.foeName }),
		),
		h(
			"p",
			{ class: "body" },
			t(`guide.${words}.text`, {
				house: match.foeName,
				squads: guide.squads,
				army: ARMY,
				build: key("openBuild"),
				map: key("toggleMap"),
				research: key("research"),
				dismiss: key("askDismiss"),
				refill: key("toggleRefill"),
				merge: key("merge"),
				formation: key("nextFormation"),
			}),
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
