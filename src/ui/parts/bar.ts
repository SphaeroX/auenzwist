import { h, type VNode } from "../vdom";

export const percent = (share: number) => Math.floor(share * 100);

/** Bar with a share from 0 to 1; a stroke marks `goal`. */
export function bar(share: number, label: string, goal?: number): VNode {
	return h(
		"span",
		{
			class: "ui-bar",
			role: "progressbar",
			"aria-label": label,
			"aria-valuenow": percent(share),
		},
		h("span", { style: `width: ${percent(share)}%` }),
		goal !== undefined && h("i", { style: `left: ${percent(goal)}%` }),
	);
}
