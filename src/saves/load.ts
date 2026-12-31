/** The order in which a save is tried. */
import { EngineMissing, SaveRefused } from "../sim/client";
import type { ProvingSimClient, SaveProblem } from "../sim/protocol";

/** Why a save cannot be played, as far as it matters to the player. */
export type Trouble = "notASave" | "otherVersion" | "damaged";

const TROUBLES: Record<SaveProblem, Trouble> = {
	notASave: "notASave",
	otherFormat: "otherVersion",
	otherRules: "otherVersion",
	otherMap: "otherVersion",
	damaged: "damaged",
};

export class LoadRefused extends Error {
	constructor(readonly trouble: Trouble) {
		super(`cannot be loaded: ${trouble}`);
	}
}

export interface TakeUpOptions {
	/** Anybody can change a file, so it is always played again. */
	isFile: boolean;
	tempo?: number | undefined;
	/** Called before the match is played again, which takes seconds. */
	onProof(): void;
}

type Started = Awaited<ReturnType<ProvingSimClient["prove"]>>;

/** Needs a fresh client: while it plays the match again it answers nothing else. */
export async function takeUp(
	sim: Pick<ProvingSimClient, "load" | "prove">,
	data: Int32Array,
	{ isFile, tempo, onProof }: TakeUpOptions,
): Promise<Started> {
	const options = tempo === undefined ? {} : { tempo };
	try {
		if (!isFile) {
			try {
				return await sim.load(data, options);
			} catch (error) {
				const isOlder =
					error instanceof SaveRefused && error.problem === "otherRules";
				if (!isOlder) throw error;
			}
		}
		onProof();
		return await sim.prove(data, options);
	} catch (error) {
		// Not the fault of the save.
		if (error instanceof EngineMissing) throw error;
		const trouble =
			error instanceof SaveRefused ? TROUBLES[error.problem] : "damaged";
		// The game wrote what lies in the browser, so it was a save once.
		const isSpoiled = trouble === "notASave" && !isFile;
		throw new LoadRefused(isSpoiled ? "damaged" : trouble);
	}
}
