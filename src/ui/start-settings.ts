/** What the start page remembers from one visit to the next. */
import { DIFFICULTIES, STANDARD_HOUSES } from "../sim/protocol";
import { isFoeChoice, isHouse, settled } from "./houses";
import type { StartState } from "./screens";

const NAME = "auenzwist.start";

export type Remembered = Pick<StartState, "difficulty" | "guide"> &
	Required<Pick<StartState, "house" | "foe">>;
type Store = Pick<Storage, "getItem" | "setItem">;

function stored(storage: Store): Record<string, unknown> {
	try {
		return JSON.parse(storage.getItem(NAME) ?? "{}") ?? {};
	} catch {
		return {};
	}
}

export function readStart(storage: Store): Remembered {
	const { difficulty, guide, house, foe } = stored(storage);
	return {
		difficulty: DIFFICULTIES.find((name) => name === difficulty) ?? "easy",
		guide: guide !== false,
		...settled(
			isHouse(house) ? house : STANDARD_HOUSES.own,
			isFoeChoice(foe) ? foe : STANDARD_HOUSES.foe,
		),
	};
}

/**
 * What to remember after a click. The address may show other houses than the remembered ones;
 * they are only kept once the player chooses a house himself.
 */
export function chosenStart(
	kept: Remembered,
	{ house, foe }: Pick<Remembered, "house" | "foe">,
	part: Partial<StartState>,
): Remembered {
	const { difficulty = kept.difficulty, guide = kept.guide } = part;
	const isChosen = part.house !== undefined || part.foe !== undefined;
	return { ...kept, difficulty, guide, ...(isChosen && { house, foe }) };
}

export function saveStart(
	storage: Store,
	{ difficulty, guide, house, foe }: Pick<StartState, keyof Remembered>,
): void {
	try {
		storage.setItem(NAME, JSON.stringify({ difficulty, guide, house, foe }));
	} catch {
		// Without storage the choice just lasts until the page is closed.
	}
}
