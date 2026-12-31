/** Question that has to be answered before anything else goes on. */
import { h, type VNode } from "../vdom";

export function askWindow(options: {
	/** Lets the focus follow when one question comes after the other. */
	key: string;
	title: string;
	text: string;
	/** One of them carries `data-autofocus`. */
	buttons: VNode[];
	isWide?: boolean;
}): VNode {
	const wide = options.isWide ? " azs-match-ask--wide" : "";
	return h(
		"div",
		{ class: "azs-veil", key: options.key },
		h(
			"section",
			{
				class: `azs-menuw azs-match-ask${wide}`,
				role: "alertdialog",
				"aria-modal": "true",
				"aria-labelledby": "ask-title",
				"aria-describedby": "ask-text",
			},
			h("h1", { class: "title-md", id: "ask-title" }, options.title),
			h("p", { class: "body", id: "ask-text" }, options.text),
			h("div", { class: "azs-menuw__row" }, options.buttons),
		),
	);
}
