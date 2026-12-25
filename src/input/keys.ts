/** Keys by state of the match. Table: `docs/design/screens/CONTROLS.md`, section 2.2. */

/** Z0 rest, Z1 choosing a building, Z2 preview, Z4 building, Z5 squad, Z6 several, Z7 dialog, Z9 end. */
export type MatchState = "Z0" | "Z1" | "Z2" | "Z4" | "Z5" | "Z6" | "Z7" | "Z9";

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
	| "openMenu"
	| "togglePause"
	| "slower"
	| "faster"
	| "cancel"
	| "confirm"
	| "confirmAdd"
	| `group${GroupNumber}`
	| `saveGroup${GroupNumber}`;

const WORLD: readonly MatchState[] = ["Z0", "Z1", "Z2", "Z4", "Z5", "Z6"];
const NOT_PLACING: readonly MatchState[] = ["Z0", "Z1", "Z4", "Z5", "Z6"];
const SQUADS: readonly MatchState[] = ["Z5", "Z6"];

const KEYS: readonly [
	code: string,
	states: readonly MatchState[],
	action: MatchAction,
][] = [
	["KeyB", ["Z0", "Z4", "Z5", "Z6"], "openBuild"],
	["KeyB", ["Z1"], "closeBuild"],
	["KeyR", ["Z2"], "rotatePreview"],
	["KeyF", SQUADS, "nextFormation"],
	["KeyH", SQUADS, "toggleHold"],
	["KeyX", SQUADS, "retreat"],
	["KeyU", SQUADS, "toggleRefill"],
	["KeyJ", SQUADS, "merge"],
	["Delete", SQUADS, "askDismiss"],
	["KeyO", ["Z4"], "togglePriority"],
	["Delete", ["Z4"], "askDemolish"],
	["KeyV", ["Z0", "Z5", "Z6"], "toggleSeveral"],
	["KeyI", WORLD, "explain"],
	["KeyC", WORLD, "showCastle"],
	["KeyK", WORLD, "toggleMap"],
	["KeyL", WORLD, "toggleLetter"],
	["KeyM", WORLD, "openMenu"],
	["KeyP", WORLD, "togglePause"],
	["Comma", WORLD, "slower"],
	["Period", WORLD, "faster"],
	["Escape", [...WORLD, "Z7"], "cancel"],
	["Backspace", [...WORLD, "Z7"], "cancel"],
	["Enter", WORLD, "confirm"],
	["Shift+Enter", ["Z5", "Z6"], "confirmAdd"],
	["Digit1", NOT_PLACING, "group1"],
	["Digit2", NOT_PLACING, "group2"],
	["Digit3", NOT_PLACING, "group3"],
	["Shift+Digit1", SQUADS, "saveGroup1"],
	["Shift+Digit2", SQUADS, "saveGroup2"],
	["Shift+Digit3", SQUADS, "saveGroup3"],
];

const SHIFT_MATTERS = /^(Digit|Enter)/;

export function keyAction(
	code: string,
	shift: boolean,
	state: MatchState,
): MatchAction | null {
	const name = shift && SHIFT_MATTERS.test(code) ? `Shift+${code}` : code;
	return (
		KEYS.find(([key, states]) => key === name && states.includes(state))?.[2] ??
		null
	);
}

export type HeldMotion =
	| { type: "pan"; x: number; y: number }
	| { type: "aim"; x: number; y: number }
	| { type: "rotate"; by: number }
	| { type: "zoom"; by: number };

const HELD: Record<string, HeldMotion> = {
	KeyW: { type: "pan", x: 0, y: -1 },
	KeyA: { type: "pan", x: -1, y: 0 },
	KeyS: { type: "pan", x: 0, y: 1 },
	KeyD: { type: "pan", x: 1, y: 0 },
	KeyQ: { type: "rotate", by: -1 },
	KeyE: { type: "rotate", by: 1 },
	KeyT: { type: "zoom", by: 1 },
	KeyG: { type: "zoom", by: -1 },
	ArrowUp: { type: "aim", x: 0, y: -1 },
	ArrowLeft: { type: "aim", x: -1, y: 0 },
	ArrowDown: { type: "aim", x: 0, y: 1 },
	ArrowRight: { type: "aim", x: 1, y: 0 },
};

/** Motion of a key that works as long as it is held, or `null`. */
export function heldKey(code: string): HeldMotion | null {
	return HELD[code] ?? null;
}
