import { t } from "../../i18n";
import type { KeySign } from "../../input/key-names";
import { CEDE_COINS, TICKS_PER_SECOND } from "../../sim/protocol";
import type { WorldView } from "../../world/view";
import { daysOf, type Feud, GRACE_DAYS } from "../feud";
import { formatSeconds } from "../format";
import type { Match, Overlay } from "../match";
import type { Message, Tone } from "../news";
import { sayingOf } from "../sayings";
import { h, type VNode } from "../vdom";
import { button, closeButton, crest, keySign, line, warning } from "./common";
import { rightsTab } from "./rights-tab";

const SIGNS: Record<Tone, VNode> = {
	info: line("letter"),
	success: line("check"),
	warning: line("warning"),
	error: line("close"),
};

/** Windows at the right edge, beside which the news keep their place. */
const WIDE: readonly Overlay[] = ["map", "mood", "goods", "market"];

export function newsBar(match: Match, _world: WorldView, now: number): VNode {
	const message = match.news.current(now);
	const { feud } = match;
	const isLetterOpen = match.overlay === "letter";
	// Beside the letter there is only the answer to what the player just did.
	const isShown = !isLetterOpen || message?.tone === "error";
	const decay = match.decayingCastles;
	const isBeside = match.overlay !== null && WIDE.includes(match.overlay);
	return h(
		"div",
		{
			class: isBeside ? `azs-dnews ui-beside-${match.overlay}` : "azs-dnews",
		},
		feud && (isLetterOpen ? letter(match, feud) : letterTab(match, feud)),
		rightsTab(match),
		isShown && message && messageBox(match, message),
		!isLetterOpen &&
			decay &&
			h(
				"p",
				{ class: "ui-chip label" },
				t("news.decaying", { ...decay, house: match.foeName }),
			),
		!isLetterOpen &&
			!message &&
			match.paused &&
			h("p", { class: "ui-chip label", role: "status" }, t("head.paused")),
	);
}

/** Only news and the letter, for a window that covers everything else. */
export function messageBar(match: Match, now: number): VNode {
	const message = match.news.current(now);
	const { feud } = match;
	return h(
		"div",
		{ class: "azs-dnews ui-beside-research" },
		// Its key does nothing in the window, so the tab does not name it.
		feud && letterTab(match, feud, null),
		message && !message.saying && messageBox(match, message),
	);
}

const timeOf = (ticks: number) => formatSeconds(ticks / TICKS_PER_SECOND);

function tabText(match: Match, feud: Feud): string {
	switch (feud.stage) {
		case "open": {
			const days = daysOf(feud.ticks);
			return days > 1
				? t("feud.tab.days", { days })
				: t("feud.tab.time", { time: timeOf(feud.ticks) });
		}
		case "peace":
			return t("feud.tab.peace", { time: timeOf(feud.ticks) });
		case "late":
			return t("feud.tab.late");
		case "march":
			return t("feud.tab.march", {
				house: match.foeName,
				time: timeOf(feud.ticks),
			});
	}
}

function letterTab(
	match: Match,
	feud: Feud,
	sign: KeySign | null | undefined = match.keys.sign("toggleLetter"),
): VNode {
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
		crest(match.houses.foe, "az-crest--sm"),
		h("span", { class: "az-dialog-tab__text label" }, tabText(match, feud)),
		sign && keySign(sign.label),
		line("down", true),
	);
}

/** When the peace ends: in days, on the last one in seconds. */
function endOfPeace(ticks: number): string {
	const days = daysOf(ticks);
	if (days === GRACE_DAYS) return t("feud.ends.three");
	if (days === 2) return t("feud.ends.two");
	return t("feud.ends.time", { time: timeOf(ticks) });
}

/** There is one letter in a match. What is announced after it is none. */
const isLetter = ({ snapshot }: Match, { stage }: Feud): boolean =>
	stage !== "march" || !snapshot?.letter;

/** The sentences of the letter. */
function letterText(match: Match, feud: Feud): string[] {
	const house = match.foeName;
	switch (feud.stage) {
		case "open": {
			const demand = t("feud.demand", { house });
			const end = `${endOfPeace(feud.ticks)} ${t("feud.peace")}`;
			const text = `${demand} ${end}`;
			// Later its "in three days" would contradict the sentence before.
			return daysOf(feud.ticks) >= GRACE_DAYS
				? [text, sayingOf(match.houses.foe, "letter")]
				: [text];
		}
		case "peace": {
			const end = t("feud.ends.time", { time: timeOf(feud.ticks) });
			return [`${t(`feud.answered.${feud.answer}`)} ${end}`, t("feud.advice")];
		}
		case "late":
			return [t("feud.late", { house }), t("feud.advice")];
		case "march":
			return [
				t(isLetter(match, feud) ? "feud.text" : "feud.march", {
					house,
					time: timeOf(feud.ticks),
				}),
				t("feud.advice"),
			];
	}
}

function letter(match: Match, feud: Feud): VNode {
	const isOpen = feud.stage === "open";
	return h(
		"section",
		{
			class: "az-dialog",
			"aria-labelledby": "letter-title",
			"aria-describedby": "letter-text",
			"data-overlay": true,
		},
		// It opened without the focus, so a screen reader has to be told.
		match.hasLetterCome &&
			h(
				"p",
				{ class: "az-sr-only", role: "status" },
				t("feud.come", { house: match.foeName }),
			),
		h(
			"header",
			{ class: "az-dialog__head" },
			crest(match.houses.foe),
			h(
				"h2",
				{
					class: "az-dialog__title title-sm",
					id: "letter-title",
					tabindex: -1,
					"data-overlay-focus": true,
				},
				t(isLetter(match, feud) ? "feud.title" : "feud.marchTitle", {
					house: match.foeName,
				}),
			),
			closeButton(t(isOpen ? "feud.later" : "feud.close"), () =>
				match.act("toggleLetter"),
			),
		),
		h(
			"div",
			{ class: "ui-letter-text", id: "letter-text" },
			letterText(match, feud).map((text) =>
				h("p", { class: "az-dialog__body body" }, text),
			),
		),
		h(
			"div",
			{ class: "az-dialog__actions" },
			isOpen ? answers(match) : toCastle(match),
		),
		isOpen && cedeHint(match),
	);
}

function answers(match: Match): VNode[] {
	return [
		button({
			label: t("feud.accept"),
			kind: "main",
			onClick: () => match.answerFeud("accept"),
			extra: { key: "accept" },
		}),
		button({
			label: t("feud.cede"),
			blocked: match.cedeBlock !== null,
			onClick: () => match.answerFeud("cede"),
			extra: { "aria-describedby": "cede-hint" },
		}),
	];
}

/** Always in sight: nobody can take the answer back. */
function cedeHint(match: Match): VNode {
	const { cedeBlock } = match;
	return h(
		"div",
		{ class: "ui-cede-hint", id: "cede-hint" },
		cedeBlock && warning(cedeBlock),
		h("p", { class: "caption" }, t("feud.cedeHint", { coins: CEDE_COINS })),
	);
}

function toCastle(match: Match): VNode[] {
	return [
		button({
			label: t("feud.toCastle"),
			kind: "main",
			onClick: () => {
				match.act("toggleLetter");
				match.showCastle();
			},
			extra: { key: "castle" },
		}),
	];
}

function messageBox(match: Match, message: Message): VNode {
	const { place, saying, tone } = message;
	return h(
		"div",
		{
			class: `az-message az-message--${tone}`,
			role: tone === "error" ? "alert" : "status",
		},
		h(
			"span",
			{ class: "az-message__icon" },
			saying ? crest(saying.house, "az-crest--sm") : SIGNS[tone],
		),
		h(
			"p",
			{ class: "az-message__text body" },
			h(
				"span",
				{ class: "az-message__word label" },
				saying?.title ?? t(`news.word.${tone}`),
			),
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
						onClick: () => match.look(place.x, place.y),
					},
					t("news.jump"),
				),
			closeButton(t("news.close"), () => match.news.close(), false),
		),
	);
}
