import { t } from "../../i18n";
import { COMPUTER } from "../../sim/protocol";
import type { WorldView } from "../../world/view";
import { formatSeconds } from "../format";
import type { Match, Overlay } from "../match";
import type { Message, Tone } from "../news";
import { h, type VNode } from "../vdom";
import { button, closeButton, crest, keySign, line } from "./common";

const SIGNS: Record<Tone, VNode> = {
	info: line("letter"),
	success: line("check"),
	warning: line("warning"),
	error: line("close"),
};

/** Windows at the right edge, beside which the news keep their place. */
const WIDE: readonly Overlay[] = ["map", "mood", "goods", "market"];

export function newsBar(match: Match, world: WorldView, now: number): VNode {
	const message = match.news.current(now);
	const seconds = match.feudSeconds;
	const isLetterOpen = match.overlay === "letter";
	const decay = match.decayingCastles;
	const isBeside = match.overlay !== null && WIDE.includes(match.overlay);
	return h(
		"div",
		{
			class: isBeside ? `azs-dnews ui-beside-${match.overlay}` : "azs-dnews",
		},
		seconds !== null &&
			(isLetterOpen ? letter(match, seconds) : letterTab(match, seconds)),
		!isLetterOpen && message && messageBox(match, world, message),
		!isLetterOpen &&
			decay &&
			h("p", { class: "ui-chip label" }, t("news.decaying", decay)),
		!isLetterOpen &&
			!message &&
			match.paused &&
			h("p", { class: "ui-chip label", role: "status" }, t("head.paused")),
	);
}

function letterTab(match: Match, seconds: number): VNode {
	const sign = match.keys.sign("toggleLetter");
	return h(
		"button",
		{
			type: "button",
			class: "az-dialog-tab",
			"aria-expanded": "false",
			"aria-keyshortcuts": sign?.shortcut,
			"data-opens": "letter",
			onClick: () => match.act("toggleLetter"),
		},
		crest(COMPUTER, "az-crest--sm"),
		h(
			"span",
			{ class: "az-dialog-tab__text label" },
			t("feud.tab", { time: formatSeconds(seconds) }),
		),
		sign && keySign(sign.label),
		line("down", true),
	);
}

function letter(match: Match, seconds: number): VNode {
	return h(
		"section",
		{
			class: "az-dialog",
			"aria-labelledby": "letter-title",
			"data-overlay": true,
		},
		h(
			"header",
			{ class: "az-dialog__head" },
			crest(COMPUTER),
			h(
				"h2",
				{
					class: "az-dialog__title title-sm",
					id: "letter-title",
					tabindex: -1,
					"data-overlay-focus": true,
				},
				t("feud.title"),
			),
			closeButton(t("feud.later"), () => match.act("toggleLetter")),
		),
		h(
			"p",
			{ class: "az-dialog__body body" },
			t("feud.text", { time: formatSeconds(seconds) }),
		),
		h("p", { class: "az-dialog__body body" }, t("feud.advice")),
		h(
			"div",
			{ class: "az-dialog__actions" },
			button({
				label: t("feud.toCastle"),
				kind: "main",
				onClick: () => {
					match.act("toggleLetter");
					match.showCastle();
				},
			}),
		),
	);
}

function messageBox(match: Match, world: WorldView, message: Message): VNode {
	const { place, tone } = message;
	return h(
		"div",
		{
			class: `az-message az-message--${tone}`,
			role: tone === "error" ? "alert" : "status",
		},
		h("span", { class: "az-message__icon" }, SIGNS[tone]),
		h(
			"p",
			{ class: "az-message__text body" },
			h("span", { class: "az-message__word label" }, t(`news.word.${tone}`)),
			message.text,
		),
		h(
			"span",
			{ class: "ui-message-buttons" },
			place &&
				h(
					"button",
					{
						type: "button",
						class: "azs-menu-link label",
						onClick: () => world.lookAt(place.x, place.y),
					},
					t("news.jump"),
				),
			closeButton(t("news.close"), () => match.news.close(), false),
		),
	);
}
