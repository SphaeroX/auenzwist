/** Names of keys as they stand on the keyboard. */
import { t } from "../i18n";

export interface KeySign {
	/** Visible sign. */
	label: string;
	/** Value for `aria-keyshortcuts`. */
	shortcut: string;
}

export const escapeSign = (): KeySign => ({
	label: t("key.escape"),
	shortcut: "Escape",
});
export const enterSign = (): KeySign => ({
	label: t("key.enter"),
	shortcut: "Enter",
});

/** Keys whose name counts, whatever character they write. */
const NAMED = [
	"Home",
	"End",
	"PageUp",
	"PageDown",
	"Insert",
	"Delete",
	"Comma",
	"Period",
] as const;
/** Keys that write something else on a German keyboard than their code says. */
const GERMAN = [
	"KeyY",
	"KeyZ",
	"Minus",
	"Equal",
	"Semicolon",
	"Backquote",
	"Backslash",
	"BracketLeft",
	"BracketRight",
	"IntlBackslash",
	"Slash",
	"Quote",
] as const;
const PAD_SIGNS: Record<string, string> = {
	NumpadAdd: "+",
	NumpadSubtract: "\u2212",
	NumpadMultiply: "\u00d7",
	NumpadDecimal: ",",
	NumpadDivide: "\u00f7",
};
const SHORTCUTS: Record<string, string> = { Comma: ",", Period: "." };

export function signOf(
	code: string,
	layout: ReadonlyMap<string, string> | null,
): KeySign {
	const named = NAMED.find((name) => name === code);
	const written = layout?.get(code)?.trim();
	if (named && !(written && !/[,.]/.test(written))) {
		return { label: t(`key.${named}`), shortcut: SHORTCUTS[code] ?? code };
	}
	if (code.startsWith("Numpad")) {
		const sign = PAD_SIGNS[code] ?? code.replace("Numpad", "");
		return { label: t("key.pad", { sign }), shortcut: sign };
	}
	const german = GERMAN.find((name) => name === code);
	const label =
		written || (german ? t(`key.${german}`) : code.replace(/^(Key|Digit)/, ""));
	// Capital letters as on the keys, but no "SS" for the sharp s.
	const capital = label.toUpperCase();
	const sign = capital.length === 1 ? capital : label;
	return { label: sign, shortcut: sign };
}
