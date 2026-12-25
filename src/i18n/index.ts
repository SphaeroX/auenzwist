import german from "./de.json";

export type TextKey = keyof typeof german;
type Texts = Partial<Record<TextKey, string>>;

/** Every language file in this folder; a new one needs no change here. */
const files = import.meta.glob<Texts>("./*.json", {
	eager: true,
	import: "default",
});

/** Texts for the first wanted language that has a file, German for all that is missing. */
export function chooseTexts(
	wanted: readonly string[],
	found: Record<string, Texts> = files,
): Record<TextKey, string> {
	const names = wanted.map((name) => name.toLowerCase().split("-")[0]);
	const file = names.map((name) => found[`./${name}.json`]).find(Boolean);
	return { ...german, ...file };
}

const texts = chooseTexts(globalThis.navigator?.languages ?? []);

/** Visible text for a key. `{name}` in the text is replaced by the parameter. */
export function t(
	key: TextKey,
	params: Record<string, string | number> = {},
): string {
	return texts[key].replace(/\{(\w+)\}/g, (hole, name: string) =>
		String(params[name] ?? hole),
	);
}
