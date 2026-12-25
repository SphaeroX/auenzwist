/**
 * Small declarative layer over the DOM. `h` describes elements, `patch` brings the page in
 * line and keeps existing elements, so focus, hover and running clicks survive every update.
 */

type Handler = (event: Event) => void;
type Attribute = string | number | boolean | null | undefined | Handler;
export type Attributes = Record<string, Attribute>;
type Child = VNode | string | number | false | null | undefined;

export interface VNode {
	tag: string;
	/** `key` forces a new element when it changes. */
	attributes: Attributes;
	/** A missing child stays as empty text and so keeps the places of the others. */
	children: (VNode | string)[];
}

export function h(
	tag: string,
	attributes: Attributes = {},
	...children: (Child | Child[])[]
): VNode {
	return {
		tag,
		attributes,
		children: children
			.flat()
			.map((child) =>
				typeof child === "object" && child !== null
					? child
					: child === null || child === undefined || child === false
						? ""
						: String(child),
			),
	};
}

export function textOf(node: VNode | string): string {
	return typeof node === "string" ? node : node.children.map(textOf).join("");
}

const PROPERTIES = new Set(["value", "checked"]);
const SVG = "http://www.w3.org/2000/svg";
const known = new WeakMap<Node, VNode>();

function setAttribute(element: Element, name: string, value: Attribute): void {
	if (name === "key") return;
	if (name.startsWith("on") || PROPERTIES.has(name)) {
		const target = element as unknown as Record<string, unknown>;
		const property = name.toLowerCase();
		if (target[property] !== value) target[property] = value ?? null;
	} else if (value === null || value === undefined || value === false) {
		element.removeAttribute(name);
	} else {
		element.setAttribute(name, value === true ? "" : String(value));
	}
}

function update(
	element: Element,
	node: VNode,
	before: VNode | undefined,
): void {
	const old = before?.attributes ?? {};
	for (const name of Object.keys({ ...old, ...node.attributes })) {
		const value = node.attributes[name];
		if (value !== old[name] || PROPERTIES.has(name)) {
			setAttribute(element, name, value);
		}
	}
	known.set(element, node);
	patch(element, node.children);
}

function create(node: VNode | string, parent: Element): Node {
	if (typeof node === "string") return document.createTextNode(node);
	const svg = node.tag === "svg" || parent.namespaceURI === SVG;
	const element = svg
		? document.createElementNS(SVG, node.tag)
		: document.createElement(node.tag);
	update(element, node, undefined);
	return element;
}

function isSame(node: VNode, before: VNode | undefined): boolean {
	return (
		before !== undefined &&
		before.tag === node.tag &&
		before.attributes.key === node.attributes.key
	);
}

export function patch(parent: Element, children: (VNode | string)[]): void {
	children.forEach((child, i) => {
		const current = parent.childNodes[i];
		if (!current) {
			parent.append(create(child, parent));
			return;
		}
		if (typeof child === "string") {
			if (current instanceof Text) {
				if (current.data !== child) current.data = child;
			} else current.replaceWith(child);
			return;
		}
		const before = known.get(current);
		if (current instanceof Element && isSame(child, before)) {
			update(current, child, before);
		} else current.replaceWith(create(child, parent));
	});
	while (parent.childNodes.length > children.length) {
		parent.lastChild?.remove();
	}
}
