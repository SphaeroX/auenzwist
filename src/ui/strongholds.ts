/** Words for portcullises and masons. Rules: `docs/research/Task_18-research.md`, section 5.2. */
import { t } from "../i18n";
import {
	type GateDrop,
	type Strongholds,
	TICKS_PER_SECOND,
	type WallPiece,
} from "../sim/protocol";

export interface Portcullis {
	/** Why it does not fall now, or `null`. */
	block: string | null;
	/** Enemies who stood below it a moment ago. */
	thrown: number;
}

export function portcullisOf({ rest, answer, thrown }: GateDrop): Portcullis {
	return { block: blockOf(rest, answer), thrown };
}

function blockOf(rest: number, answer: GateDrop["answer"]): string | null {
	// After its fall the gate is shut as well, but the rest tells more.
	if (rest > 0) {
		const seconds = Math.ceil(rest / TICKS_PER_SECOND);
		return seconds === 1
			? t("wall.drop.restsOne")
			: t("wall.drop.rests", { seconds });
	}
	switch (answer) {
		case "ok":
			return null;
		case "blocked":
			return t("wall.drop.noRoom");
		case "unknownTarget":
			return t("wall.drop.isShut");
		default:
			return t(`reason.${answer}`);
	}
}

export function thrownText(portcullis: Portcullis | null): string | null {
	const count = portcullis?.thrown ?? 0;
	if (count === 0) return null;
	return count === 1
		? t("wall.drop.thrownOne")
		: t("wall.drop.thrown", { count });
}

/** What the masons do on these pieces, `null` if nothing is damaged or nobody knows how. */
export function masonsText(
	{ damaged }: Strongholds,
	pieces: readonly WallPiece[],
): string | null {
	const answers = pieces.flatMap(({ id }) => damaged.get(id) ?? []);
	if (answers.length === 0) return null;
	if (answers.includes("ok")) return t("wall.masons.work");
	return answers.includes("enemyNear")
		? t("wall.masons.enemies")
		: t("wall.masons.poor");
}
