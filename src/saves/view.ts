/** What the save of the simulation does not know, because only the page needs it. */
import { MARKETS } from "../sim/protocol";
import { type ChronicleView, TURNING_POINTS } from "../ui/chronicle";
import { GOALS, type Goal } from "../ui/guide";

export interface MatchView {
	/** Squads of the groups 1 to 3. */
	groups: number[][];
	chronicle: ChronicleView;
	/** Reached goals of the introduction; `null` once it is finished or skipped. */
	guide: Goal[] | null;
	/** The market that changed its house last. Missing in older saves. */
	lastMarket?: number;
}

const GROUPS = 3;

type Unknown<T> = { [Key in keyof T]?: unknown };

const isCount = (value: unknown): value is number =>
	Number.isSafeInteger(value) && (value as number) >= 0;
const isListOf = <T>(
	value: unknown,
	isOne: (one: unknown) => one is T,
): value is T[] => Array.isArray(value) && value.every(isOne);
const isIds = (value: unknown): value is number[] => isListOf(value, isCount);
const isGoal = (value: unknown): value is Goal =>
	GOALS.some((goal) => goal === value);
const isPoint = (value: unknown): value is ChronicleView["points"][number] =>
	Array.isArray(value) &&
	value.length === 2 &&
	TURNING_POINTS.some((point) => point === value[0]) &&
	isCount(value[1]);

function readChronicle(value: unknown): ChronicleView | null {
	if (typeof value !== "object" || value === null) return null;
	const {
		points,
		lowestMood,
		residentsLeft,
		buildingsLost,
		attackedWithoutSquads,
		isPartial,
	} = value as Unknown<ChronicleView>;
	const isWhole =
		isListOf(points, isPoint) &&
		isCount(lowestMood) &&
		lowestMood <= 100 &&
		isCount(residentsLeft) &&
		isCount(buildingsLost) &&
		typeof attackedWithoutSquads === "boolean" &&
		typeof isPartial === "boolean";
	return isWhole
		? {
				points,
				lowestMood,
				residentsLeft,
				buildingsLost,
				attackedWithoutSquads,
				isPartial,
			}
		: null;
}

/** `null` if anything in it makes no sense: then the match goes on without it. */
export function readView(value: unknown): MatchView | null {
	if (typeof value !== "object" || value === null) return null;
	const { groups, guide, lastMarket, ...rest } = value as Unknown<MatchView>;
	const chronicle = readChronicle(rest.chronicle);
	const isWhole =
		isListOf(groups, isIds) &&
		groups.length === GROUPS &&
		(guide === null || isListOf(guide, isGoal));
	if (!chronicle || !isWhole) return null;
	const isMarket = isCount(lastMarket) && lastMarket < MARKETS.length;
	return { groups, chronicle, guide, ...(isMarket && { lastMarket }) };
}
