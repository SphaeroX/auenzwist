/** Settings while their window is open: records a new key and tells why one is refused. */
import { t } from "../i18n";
import type { KeyBindings } from "../input/bindings";
import { isAssignable } from "../input/bindings";
import { signOf } from "../input/key-names";
import { DEFAULT_CODES, type KeyId } from "../input/keys";
import { SoundSettings } from "../sound/sound-settings";
import { GraphicsSettings } from "./graphics-settings";

/** Areas of the window, in the order of their tabs. */
export const TABS = ["keys", "sound", "graphics"] as const;
export type Tab = (typeof TABS)[number];

const FIXED = [
	"Enter",
	"Space",
	"Backspace",
	"ArrowUp",
	"ArrowDown",
	"ArrowLeft",
	"ArrowRight",
] as const;
/** Keys that open the search in some browsers where they write one of its signs. */
const SEARCH = /^(Slash|Quote|NumpadDivide)$/;
const SEARCH_SIGN = /^[/']$/;

type KeyPress = Pick<
	KeyboardEvent,
	"code" | "key" | "ctrlKey" | "altKey" | "metaKey" | "repeat"
> & { preventDefault(): void };

export class KeySettings {
	tab: Tab = "keys";
	/** Action that waits for its new key. */
	listening: KeyId | null = null;
	/** Why the last key was refused. */
	trouble: { id: KeyId; text: string; label: string } | null = null;
	/** Told after every change, for pages that are not drawn all the time. */
	onChange: () => void = () => {};

	constructor(
		readonly keys: KeyBindings,
		readonly sound = new SoundSettings(),
		readonly graphics = new GraphicsSettings(),
	) {
		sound.onChange = () => this.onChange();
		graphics.onChange = () => this.onChange();
	}

	/** A recording ends without a change. */
	chooseTab(tab: Tab): void {
		this.tab = tab;
		this.listening = null;
		this.trouble = null;
		this.onChange();
	}

	listen(id: KeyId): void {
		if (this.keys.off) return;
		this.listening = id;
		this.trouble = null;
		this.onChange();
	}

	stopListening(): void {
		if (!this.listening && !this.trouble) return;
		this.listening = null;
		this.trouble = null;
		this.onChange();
	}

	/** The window was closed. */
	close(): void {
		this.tab = "keys";
		this.keys.forgetUndo();
		this.stopListening();
	}

	/** Returns whether the key was meant for the recording. */
	keyDown(event: KeyPress): boolean {
		const { listening: id } = this;
		if (!id || event.ctrlKey || event.altKey || event.metaKey) return false;
		if (event.code === "Tab") {
			this.stopListening();
			return true;
		}
		event.preventDefault();
		// The key that began the recording may still be down.
		if (event.repeat) return true;
		if (event.code === "Escape") this.stopListening();
		else this.record(id, event);
		return true;
	}

	private record(id: KeyId, { code, key }: KeyPress): void {
		const opensSearch = SEARCH.test(code) && SEARCH_SIGN.test(key);
		// Without a layout only the press itself tells that the keyboard is no German one.
		const isForeign = opensSearch && !code.startsWith("Numpad");
		const label = isForeign ? key : this.labelOf(code);
		const holder = isAssignable(code) ? this.keys.assign(id, code) : null;
		const text = holder
			? t("settings.taken", { key: label, name: nameOfAction(holder) })
			: refusal(code, label, opensSearch);
		this.trouble = text ? { id, text, label } : null;
		if (!text) this.listening = null;
		this.onChange();
	}

	reset(id: KeyId): void {
		if (this.keys.off) return;
		const holder = this.keys.reset(id);
		this.listening = null;
		const label = this.labelOf(DEFAULT_CODES[id]);
		this.trouble = holder && {
			id,
			label,
			text: t("settings.resetTaken", {
				key: label,
				name: nameOfAction(holder),
			}),
		};
		this.onChange();
	}

	/** Resets all keys, or takes that back. */
	resetAll(): void {
		const { keys } = this;
		if (keys.off) return;
		if (keys.canUndo) keys.undo();
		else if (keys.changes > 0) keys.resetAll();
		this.listening = null;
		this.trouble = null;
		this.onChange();
	}

	toggleOff(): void {
		this.listening = null;
		this.trouble = null;
		this.keys.forgetUndo();
		this.keys.setOff(!this.keys.off);
		this.onChange();
	}

	labelOf(code: string): string {
		const fixed = fixedName(code);
		return fixed ?? signOf(code, this.keys.layout).label;
	}
}

export function nameOfAction(id: KeyId): string {
	return t(`settings.name.${id}`);
}

function fixedName(code: string): string | null {
	if (code.startsWith("Shift")) return t("key.shift");
	const name = FIXED.find((fixed) => fixed === code.replace("Numpad", ""));
	return name ? t(`key.fixed.${name}`) : null;
}

/** Why a key can have no action, `null` if it can. */
function refusal(
	code: string,
	key: string,
	opensSearch: boolean,
): string | null {
	if (isAssignable(code)) return null;
	if (fixedName(code)) return t("settings.fixed", { key });
	return opensSearch || /^F\d+$/.test(code)
		? t("settings.browser", { key })
		: t("settings.impossible");
}
