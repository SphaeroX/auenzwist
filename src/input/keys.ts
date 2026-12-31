/** Keys by state of the match. Table: `docs/design/screens/CONTROLS.md`, section 2.2. */

/** Z0 rest, Z1 choosing a building, Z2 preview, Z3 laying a line, Z4 building, Z5 squad, Z6 several, Z7 dialog, Z8 research, Z9 end. */
export type MatchState =
	"Z0" | "Z1" | "Z2" | "Z3" | "Z4" | "Z5" | "Z6" | "Z7" | "Z8" | "Z9";

type GroupNumber = 1 | 2 | 3;
export type MatchAction =
	| "openBuild"
	| "closeBuild"
	| "rotatePreview"
	| "nextFormation"
	| "toggleHold"
	| "retreat"
	| "toggleRefill"
	| "merge"
	| "askDismiss"
	| "togglePriority"
	| "askDemolish"
	| "toggleSeveral"
	| "explain"
	| "showCastle"
	| "toggleMap"
	| "toggleLetter"
	| "toggleResearch"
	| "openMenu"
	| "togglePause"
	| "slower"
	| "faster"
	| "cancel"
	| "confirm"
	| "confirmAdd"
	| `group${GroupNumber}`
	| `saveGroup${GroupNumber}`;

const WORLD: readonly MatchState[] = ["Z0", "Z1", "Z2", "Z3", "Z4", "Z5", "Z6"];
const NOT_PLACING: readonly MatchState[] = ["Z0", "Z1", "Z4", "Z5", "Z6"];
/** The match goes on under the window of the research, so clock and menu stay in reach. */
const RUNNING: readonly MatchState[] = [...WORLD, "Z8"];
const SQUADS: readonly MatchState[] = ["Z5", "Z6"];

/** Actions whose key the player can change, in the order of the settings. */
export const KEY_IDS = [
	"panUp",
	"panLeft",
	"panDown",
	"panRight",
	"turnLeft",
	"turnRight",
	"closer",
	"farther",
	"showCastle",
	"toggleMap",
	"openBuild",
	"rotatePreview",
	"togglePriority",
	"askDemolish",
	"togglePause",
	"slower",
	"faster",
	"toggleLetter",
	"explain",
	"openMenu",
	"nextFormation",
	"toggleHold",
	"retreat",
	"toggleRefill",
	"merge",
	"askDismiss",
	"toggleSeveral",
	"group1",
	"group2",
	"group3",
] as const;
/**
 * Works only in matches with research. The settings hold for every match and always show it:
 * else nobody could tell why its key is taken.
 */
export const RESEARCH_KEY_IDS = ["research"] as const;
const ALL_IDS = [...KEY_IDS, ...RESEARCH_KEY_IDS];
export type KeyId = (typeof ALL_IDS)[number];
/** `KeyboardEvent.code` of every action, `null` without a key. */
export type KeyCodes = Readonly<Record<KeyId, string | null>>;

export const DEFAULT_CODES: Readonly<Record<KeyId, string>> = {
	panUp: "KeyW",
	panLeft: "KeyA",
	panDown: "KeyS",
	panRight: "KeyD",
	turnLeft: "KeyQ",
	turnRight: "KeyE",
	closer: "KeyT",
	farther: "KeyG",
	showCastle: "KeyC",
	toggleMap: "KeyK",
	openBuild: "KeyB",
	rotatePreview: "KeyR",
	togglePriority: "KeyO",
	askDemolish: "Delete",
	togglePause: "KeyP",
	slower: "Comma",
	faster: "Period",
	toggleLetter: "KeyL",
	explain: "KeyI",
	openMenu: "KeyM",
	nextFormation: "KeyF",
	toggleHold: "KeyH",
	retreat: "KeyX",
	toggleRefill: "KeyU",
	merge: "KeyJ",
	askDismiss: "Delete",
	toggleSeveral: "KeyV",
	group1: "Digit1",
	group2: "Digit2",
	group3: "Digit3",
	research: "KeyN",
};

type StateActions = readonly (readonly [readonly MatchState[], MatchAction])[];
type HeldId =
	| "panUp"
	| "panLeft"
	| "panDown"
	| "panRight"
	| "turnLeft"
	| "turnRight"
	| "closer"
	| "farther";

const ACTIONS: Record<Exclude<KeyId, HeldId>, StateActions> = {
	openBuild: [
		[["Z0", "Z4", "Z5", "Z6"], "openBuild"],
		[["Z1"], "closeBuild"],
	],
	/** With a squad it opens what the squad can do in a siege. */
	rotatePreview: [[["Z2", "Z3", "Z4", "Z5", "Z6"], "rotatePreview"]],
	nextFormation: [[SQUADS, "nextFormation"]],
	toggleHold: [[SQUADS, "toggleHold"]],
	retreat: [[SQUADS, "retreat"]],
	toggleRefill: [[SQUADS, "toggleRefill"]],
	merge: [[SQUADS, "merge"]],
	askDismiss: [[SQUADS, "askDismiss"]],
	togglePriority: [[["Z4"], "togglePriority"]],
	askDemolish: [[["Z4"], "askDemolish"]],
	toggleSeveral: [[["Z0", "Z5", "Z6"], "toggleSeveral"]],
	explain: [[WORLD, "explain"]],
	showCastle: [[WORLD, "showCastle"]],
	toggleMap: [[WORLD, "toggleMap"]],
	toggleLetter: [[WORLD, "toggleLetter"]],
	openMenu: [[RUNNING, "openMenu"]],
	togglePause: [[RUNNING, "togglePause"]],
	slower: [[RUNNING, "slower"]],
	faster: [[RUNNING, "faster"]],
	group1: [[NOT_PLACING, "group1"]],
	group2: [[NOT_PLACING, "group2"]],
	group3: [[NOT_PLACING, "group3"]],
	research: [[[...NOT_PLACING, "Z8"], "toggleResearch"]],
};

/** With Shift the keys of the groups save, all others do the same as without. */
const SHIFTED: Partial<Record<KeyId, MatchAction>> = {
	group1: "saveGroup1",
	group2: "saveGroup2",
	group3: "saveGroup3",
};

export type HeldMotion =
	| { type: "pan"; x: number; y: number }
	| { type: "aim"; x: number; y: number }
	| { type: "rotate"; by: number }
	| { type: "zoom"; by: number };

const HELD: Record<HeldId, HeldMotion> = {
	panUp: { type: "pan", x: 0, y: -1 },
	panLeft: { type: "pan", x: -1, y: 0 },
	panDown: { type: "pan", x: 0, y: 1 },
	panRight: { type: "pan", x: 1, y: 0 },
	turnLeft: { type: "rotate", by: -1 },
	turnRight: { type: "rotate", by: 1 },
	closer: { type: "zoom", by: 1 },
	farther: { type: "zoom", by: -1 },
};

/** The arrows stay fixed: with Enter and Escape they are the way through without a mouse. */
const ARROWS: Record<string, HeldMotion> = {
	ArrowUp: { type: "aim", x: 0, y: -1 },
	ArrowLeft: { type: "aim", x: -1, y: 0 },
	ArrowDown: { type: "aim", x: 0, y: 1 },
	ArrowRight: { type: "aim", x: 1, y: 0 },
};

const isHeld = (id: KeyId): id is HeldId => id in HELD;

/** States in which the key of an action does something. */
export function statesOf(id: KeyId): readonly MatchState[] {
	return isHeld(id) ? WORLD : ACTIONS[id].flatMap(([states]) => states);
}

/** What the key does now, or `null`. */
export function keyAction(
	code: string,
	shift: boolean,
	state: MatchState,
	codes: KeyCodes = DEFAULT_CODES,
): MatchAction | null {
	if (code === "Escape" || code === "Backspace") {
		return state === "Z9" ? null : "cancel";
	}
	if (code === "Enter") {
		if (!shift) return WORLD.includes(state) ? "confirm" : null;
		return SQUADS.includes(state) ? "confirmAdd" : null;
	}
	for (const id of ALL_IDS) {
		if (codes[id] !== code || isHeld(id)) continue;
		const saving = shift ? SHIFTED[id] : undefined;
		if (saving) return SQUADS.includes(state) ? saving : null;
		const found = ACTIONS[id].find(([states]) => states.includes(state));
		if (found) return found[1];
	}
	return null;
}

/** Motion of a key that works as long as it is held, or `null`. */
export function heldKey(
	code: string,
	codes: KeyCodes = DEFAULT_CODES,
): HeldMotion | null {
	const id = KEY_IDS.find((name) => codes[name] === code && isHeld(name));
	return id && isHeld(id) ? HELD[id] : (ARROWS[code] ?? null);
}
