/** What the interface tells about kinds of troops and formations. Board: `WarMarks`. */
import { type TextKey, t } from "../i18n";
import type {
	Formation,
	FormationDefinition,
	StandingBuilding,
	StandingKind,
	TroopDefinition,
	TroopKind,
	WarTroopDefinition,
} from "../sim/protocol";
import { HUMAN } from "../sim/protocol";

/** In the order of the board, three in a row. */
export const TRAINING_ORDER: readonly TroopKind[] = [
	"spearman",
	"archer",
	"sapper",
	"shieldBearer",
	"footKnight",
	"mountedKnight",
];

/**
 * Whom each kind beats at the same price, from the measured fights in `docs/demo.md`.
 * Everybody beats sappers; that is said only where they are the main prey.
 */
export const STRONG_AGAINST: Readonly<Record<TroopKind, readonly TroopKind[]>> =
	{
		spearman: ["footKnight", "mountedKnight"],
		archer: ["footKnight", "sapper"],
		sapper: [],
		shieldBearer: ["spearman", "archer"],
		footKnight: ["shieldBearer"],
		mountedKnight: ["archer", "shieldBearer", "sapper"],
	};

const NEEDS: Partial<Record<StandingKind, TextKey>> = {
	smithy: "reason.needsSmithy",
	grainField: "reason.needsGrainField",
};

const isWar = (troop: TroopDefinition): troop is WarTroopDefinition =>
	"needs" in troop;

/** All kinds that beat this one, first the one that does it best. */
export function weakAgainst(troop: TroopDefinition): TroopKind[] {
	const best = isWar(troop) ? [troop.counter] : [];
	const others = TRAINING_ORDER.filter(
		(kind) => !best.includes(kind) && STRONG_AGAINST[kind].includes(troop.kind),
	);
	return [...best, ...others];
}

/** Finished buildings that this kind still lacks. */
export function missingBuildings(
	troop: TroopDefinition,
	buildings: readonly StandingBuilding[],
): StandingKind[] {
	const has = (wanted: StandingKind) =>
		buildings.some(
			({ kind, owner, progress }) =>
				kind === wanted && owner === HUMAN && progress >= 1,
		);
	return isWar(troop) ? troop.needs.filter((kind) => !has(kind)) : [];
}

/** Whole sentences about the buildings that are missing. */
export function needSentences(missing: readonly StandingKind[]): string[] {
	return missing.flatMap((kind) => {
		const key = NEEDS[kind];
		return key ? [t(key)] : [];
	});
}

/** The missing buildings in a few words, or `null`. */
export function needBlock(
	troop: TroopDefinition,
	buildings: readonly StandingBuilding[],
): string | null {
	const missing = missingBuildings(troop, buildings);
	const [first, second] = missing.map((kind) => t(`building.${kind}.name`));
	if (!first) return null;
	return second
		? t("training.lacksTwo", { first, second })
		: t("training.lacksOne", { first });
}

/** "+30 %", with a real minus sign. */
export function difference(percent: number): string {
	const by = percent - 100;
	if (by === 0) return t("squad.effect.same");
	return `${by > 0 ? "+" : "−"}${Math.abs(by)}\u00a0%`;
}

export interface Effect {
	name: string;
	amount: string;
	/** 1 helps, -1 harms, 0 neither. */
	sign: -1 | 0 | 1;
}

/** Everything a formation changes. */
export function effectsOf(
	formation: Formation,
	values: FormationDefinition,
	wedgeOnShields: number,
): Effect[] {
	const effect = (name: string, percent: number, isHarm = false): Effect => ({
		name,
		amount: difference(percent),
		sign: percent === 100 ? 0 : percent > 100 === isHarm ? -1 : 1,
	});
	const list = [
		effect(t("squad.effect.speed"), values.speed),
		effect(t("squad.effect.attack"), values.attack),
		effect(t("squad.effect.close"), values.closeHarm, true),
		effect(t("squad.effect.arrows"), values.arrowHarm, true),
	];
	if (formation === "wedge") {
		const amount = difference(wedgeOnShields);
		list.push({
			name: t("squad.effect.onShields"),
			amount: t("squad.effect.further", { amount }),
			sign: -1,
		});
	}
	return list;
}
