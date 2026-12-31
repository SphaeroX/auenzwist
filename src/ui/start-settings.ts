/** What the start page remembers from one visit to the next. */
import { DIFFICULTIES, isLand, STANDARD_HOUSES } from "../sim/protocol";
import { isFoeChoice, isHouse, settled } from "./houses";
import { SMALL_LAND, type StartState } from "./screens";

const NAME = "auenzwist.start";

/** `land` is only there once the player chose one. */
export type Remembered = Pick<StartState, "difficulty" | "guide" | "land"> &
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
	const { difficulty, guide, house, foe, land: size } = stored(storage);
	const land = { size: size as number, seats: SMALL_LAND.seats };
	return {
		difficulty: DIFFICULTIES.find((name) => name === difficulty) ?? "easy",
		guide: guide !== false,
		...settled(
			isHouse(house) ? house : STANDARD_HOUSES.own,
			isFoeChoice(foe) ? foe : STANDARD_HOUSES.foe,
		),
		...(isLand(land) && { land }),
	};
}

/**
 * What to remember after a click. The address may show other houses than the remembered ones;
 * they are only kept once the player chooses a house himself. The same goes for the land.
 */
export function chosenStart(
	kept: Remembered,
	{ house, foe }: Pick<Remembered, "house" | "foe">,
	part: Partial<StartState>,
): Remembered {
	const {
		difficulty = kept.difficulty,
		guide = kept.guide,
		land = kept.land,
	} = part;
	const isChosen = part.house !== undefined || part.foe !== undefined;
	return {
		...kept,
		difficulty,
		guide,
		...(land && { land }),
		...(isChosen && { house, foe }),
	};
}

export function saveStart(
	storage: Store,
	{ difficulty, guide, house, foe, land }: Pick<StartState, keyof Remembered>,
): void {
	const entry = { difficulty, guide, house, foe, land: land?.size };
	try {
		storage.setItem(NAME, JSON.stringify(entry));
	} catch {
		// Without storage the choice just lasts until the page is closed.
	}
}
