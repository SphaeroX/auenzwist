/** Finds things in the described pages of the interface, without a DOM. */
import { textOf, type VNode } from "../../src/ui/vdom";

export const every = (node: VNode | string): VNode[] =>
	typeof node === "string" ? [] : [node, ...node.children.flatMap(every)];

export const having = (node: VNode, name: string, value: unknown): VNode[] =>
	every(node).filter((part) => part.attributes[name] === value);

/** The button whose name for screen readers, or whose text, matches. */
export function buttonIn(node: VNode, name: string | RegExp): VNode {
	const nameOf = (button: VNode) =>
		String(button.attributes["aria-label"] ?? textOf(button));
	const found = every(node).find(
		(part) =>
			part.tag === "button" &&
			(typeof name === "string"
				? nameOf(part) === name
				: name.test(nameOf(part))),
	);
	if (!found) throw new Error(`no button ${name}`);
	return found;
}

export const press = (button: VNode): void =>
	(button.attributes.onClick as () => void)();

export const isBlocked = (button: VNode): boolean =>
	button.attributes["aria-disabled"] === "true";
