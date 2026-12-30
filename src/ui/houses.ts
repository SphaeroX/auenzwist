/** Names, marks and the choice of the two houses of a match. */
import { t } from "../i18n";
import { HOUSES, type House, type Houses, HUMAN } from "../sim/protocol";

/** What the player can choose as opponent: a house, or whichever is drawn. */
export type FoeChoice = House | "drawn";

export const isHouse = (name: unknown): name is House =>
	HOUSES.some((house) => house === name);
export const isFoeChoice = (name: unknown): name is FoeChoice =>
	name === "drawn" || isHouse(name);

export const houseName = (house: House): string => t(`house.${house}`);

export const houseOf = ({ own, foe }: Houses, owner: number): House =>
	owner === HUMAN ? own : foe;

/** Never the same house twice: then the lot chooses the opponent. */
export const settled = (house: House, foe: FoeChoice) => ({
	house,
	foe: foe === house ? ("drawn" as const) : foe,
});

/** The house of the opponent for one match. `random` as `Math.random`. */
export function drawFoe(
	own: House,
	foe: FoeChoice,
	random: () => number = Math.random,
): House {
	if (foe !== "drawn") return foe;
	const others = HOUSES.filter((house) => house !== own);
	return others[Math.floor(random() * others.length)] ?? "sturmhut";
}

/** Tokens for a mark on the map. The light house needs a dark edge, the others a light one. */
export const houseColors = (house: House) => ({
	fill: `--house-${house}`,
	edge: house === "quendelstein" ? "--ink" : "--parchment-100",
});
