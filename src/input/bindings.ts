/** Keys as the player chose them. Rules: `docs/design/screens/CONTROLS.md`, section 2.7. */
import { type KeySign, signOf } from "./key-names";
import {
	DEFAULT_CODES,
	KEY_IDS,
	type KeyCodes,
	type KeyId,
	statesOf,
} from "./keys";

const STORAGE = "auenzwist.keys";
/** Keys with a character or a name of their own; all others stay with browser and system. */
const ASSIGNABLE =
	/^(Key[A-Z]|Digit\d|Numpad(\d|Add|Subtract|Multiply|Decimal)|Home|End|PageUp|PageDown|Insert|Delete|Comma|Period|Minus|Equal|Semicolon|Backquote|Backslash|Bracket(Left|Right)|IntlBackslash)$/;

type Own = Partial<Record<KeyId, string>>;
type KeyStorage = Pick<Storage, "getItem" | "setItem">;

export function isAssignable(code: unknown): code is string {
	return typeof code === "string" && ASSIGNABLE.test(code);
}

function meet(a: KeyId, b: KeyId): boolean {
	const states = statesOf(b);
	return statesOf(a).some((state) => states.includes(state));
}

/** Another action that the key would trigger in one of the same states. */
function holderOf(
	code: string,
	id: KeyId,
	codes: Partial<KeyCodes>,
	ids: readonly KeyId[],
): KeyId | null {
	const isTaken = (other: KeyId) =>
		other !== id && codes[other] === code && meet(id, other);
	return ids.find(isTaken) ?? null;
}

/** An own choice goes before the standard key of another action, which then has none. */
function complete(own: Own, ids: readonly KeyId[]): KeyCodes {
	const codes: Partial<Record<KeyId, string | null>> = { ...own };
	for (const id of ids) {
		if (own[id]) continue;
		const code = DEFAULT_CODES[id];
		codes[id] = holderOf(code, id, codes, ids) ? null : code;
	}
	return codes as KeyCodes;
}

/** Takes from the storage only what still makes sense. */
function read(
	text: string | null,
	ids: readonly KeyId[],
): { own: Own; off: boolean } {
	const stored: unknown = JSON.parse(text ?? "null");
	const { codes, off } = (stored ?? {}) as { codes?: unknown; off?: unknown };
	const own: Own = {};
	if (typeof codes === "object" && codes !== null) {
		for (const id of ids) {
			const code = Object.hasOwn(codes, id)
				? (codes as Record<string, unknown>)[id]
				: null;
			const isUsable = isAssignable(code) && code !== DEFAULT_CODES[id];
			if (isUsable && !holderOf(code, id, own, ids)) own[id] = code;
		}
	}
	return { own, off: off === true };
}

export class KeyBindings {
	/** Characters on the keyboard of the player, where the browser tells them. */
	layout: ReadonlyMap<string, string> | null = null;
	private own: Own = {};
	private isOff = false;
	private chosen: KeyCodes;
	private before: Own | null = null;
	private readonly none: KeyCodes;

	constructor(
		private readonly storage?: KeyStorage,
		/** Actions that there are, in the order in which they keep their standard key. */
		readonly ids: readonly KeyId[] = KEY_IDS,
	) {
		this.none = Object.fromEntries(
			ids.map((id) => [id, null]),
		) as unknown as KeyCodes;
		try {
			const { own, off } = read(storage?.getItem(STORAGE) ?? null, ids);
			this.own = own;
			this.isOff = off;
		} catch {
			// Unreadable or forbidden: the standard keys work.
		}
		this.chosen = complete(this.own, ids);
	}

	/** What works now. */
	get codes(): KeyCodes {
		return this.isOff ? this.none : this.chosen;
	}

	/** The chosen key, also while all are switched off. */
	codeOf(id: KeyId): string | null {
		return this.chosen[id] ?? null;
	}

	/** Sign for buttons and texts; nothing without a key. */
	sign(id: KeyId): KeySign | undefined {
		const code = this.codes[id];
		return code ? signOf(code, this.layout) : undefined;
	}

	get off(): boolean {
		return this.isOff;
	}

	setOff(off: boolean): void {
		this.isOff = off;
		this.save();
	}

	/** Number of actions that are not on their standard key. */
	get changes(): number {
		return this.ids.filter((id) => this.isChanged(id)).length;
	}

	isChanged(id: KeyId): boolean {
		return this.chosen[id] !== DEFAULT_CODES[id];
	}

	/** Returns the action that already has the key; then nothing changes. */
	assign(id: KeyId, code: string): KeyId | null {
		const holder = holderOf(code, id, this.chosen, this.ids);
		if (holder || !isAssignable(code)) return holder;
		const own = { ...this.own };
		if (code === DEFAULT_CODES[id]) delete own[id];
		else own[id] = code;
		this.change(own);
		this.before = null;
		return null;
	}

	reset(id: KeyId): KeyId | null {
		return this.assign(id, DEFAULT_CODES[id]);
	}

	resetAll(): void {
		const before = this.own;
		this.change({});
		this.before = before;
	}

	get canUndo(): boolean {
		return this.before !== null;
	}

	/** Takes back `resetAll`. */
	undo(): void {
		if (this.before) this.change(this.before);
		this.before = null;
	}

	forgetUndo(): void {
		this.before = null;
	}

	private change(own: Own): void {
		this.own = own;
		this.chosen = complete(own, this.ids);
		this.save();
	}

	private save(): void {
		try {
			const { own: codes, isOff: off } = this;
			this.storage?.setItem(STORAGE, JSON.stringify({ codes, off }));
		} catch {
			// Without storage the choice lasts until the page is closed.
		}
	}
}
