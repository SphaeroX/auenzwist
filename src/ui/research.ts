/** What the player may study, why not, and how far it is. Rules: `docs/research/Task_18-research.md`. */
import { t } from "../i18n";
import {
	ADVANCES,
	type Advance,
	type AdvanceRules,
	type Command,
	type Goods,
	type PlayerState,
	RESEARCH_WAYS,
	type ResearchRules,
	type ResearchState,
	type StandingBuilding,
	TICKS_PER_SECOND,
} from "../sim/protocol";
import { formatSeconds } from "./format";
import { goodsBlock, goodsInWords } from "./rules";

/**
 * Advances that do something in the match. The others can be read but not begun: nobody shall
 * pay for what has no effect. Goes away with the last step of Task_18. `portcullis` and `tollRight`
 * work as well, but committed tests still expect them to be missing: `Roadmap/Tasks/RUN_Task_18.md`, notes.
 */
export const BUILT_ADVANCES: readonly Advance[] = [
	"marketOrder",
	"staple",
	"escortRight",
	"exchange",
	"hiredTroops",
	"marketDay",
	"masonsLodge",
	"moat",
	"outwall",
	"hoardings",
	"keep",
	"outwork",
	"smithcraft",
	"marchOrder",
	"lanceCharge",
	"spearWall",
	"fieldCamp",
	"masterArmourer",
	"encirclement",
];

export type StepState = "done" | "run" | "later" | "shut" | "locked" | "open";

/** The research that runs. */
export interface RunningView {
	advance: Advance;
	/** Until the end at the pace of now, `null` while nobody writes. */
	time: string | null;
	/** From 0 to 1. */
	share: number;
	scribes: number;
	places: number;
}

type AllRules = Readonly<Record<Advance, AdvanceRules>>;

/** Everything in one step, from the first way to the last. */
const column = (rules: AllRules, step: number) =>
	RESEARCH_WAYS.flatMap((way) =>
		ADVANCES.filter((id) => rules[id].way === way && rules[id].step === step),
	);

/** The step beside this one; at the edge it stays. `x` goes along the way, `y` down. */
export function nextStep(
	rules: AllRules,
	from: Advance,
	x: number,
	y: number,
): Advance {
	const { way, step } = rules[from];
	if (y !== 0) {
		const all = column(rules, step);
		const at = Math.max(0, all.indexOf(from) + y);
		return all[at] ?? from;
	}
	return (
		ADVANCES.find(
			(id) => rules[id].way === way && rules[id].step === step + x,
		) ?? from
	);
}

interface ResearchParts {
	rules: ResearchRules;
	built: readonly Advance[];
	state(): ResearchState | undefined;
	player(): PlayerState | null;
	/** The own scriptorium, also unfinished. */
	desk(): StandingBuilding | undefined;
	/** What the introduction leads to. */
	advised(): Advance | null;
	send(command: Command): Promise<unknown>;
}

export class ResearchWork {
	/** The match goes on behind the window. */
	isOpen = false;
	/** The step in the preview. */
	chosen: Advance = ADVANCES[0];
	/** The simulation has not answered yet. */
	private isAsking = false;

	constructor(private readonly parts: ResearchParts) {}

	get rules(): ResearchRules {
		return this.parts.rules;
	}

	/** The own scriptorium, also unfinished. */
	get desk(): StandingBuilding | undefined {
		return this.parts.desk();
	}

	get hasDesk(): boolean {
		return this.parts.state()?.hasDesk ?? false;
	}

	knows(id: Advance): boolean {
		return this.parts.state()?.known.has(id) ?? false;
	}

	open(): void {
		this.isOpen = true;
		this.chosen = this.due;
	}

	close(): void {
		this.isOpen = false;
	}

	choose(id: Advance): void {
		this.chosen = id;
	}

	/** What comes next: the running one, the advised one, else the first that can be begun. */
	private get due(): Advance {
		const { running } = this;
		if (running) return running.advance;
		const advised = this.parts.advised();
		if (advised && this.stateOf(advised) !== "done") return advised;
		return (
			ADVANCES.find((id) => this.stateOf(id) === "open") ??
			ADVANCES.find((id) => this.stateOf(id) !== "done") ??
			ADVANCES[0]
		);
	}

	get running(): RunningView | null {
		const { running, scribes = 0 } = this.parts.state() ?? {};
		if (!running) return null;
		const { advance, left } = running;
		const places = this.rules.scribes;
		const seconds = left / Math.max(1, scribes) / TICKS_PER_SECOND;
		return {
			advance,
			time: scribes > 0 ? formatSeconds(seconds) : null,
			share: 1 - left / (this.rules.advances[advance].ticks * places),
			scribes,
			places,
		};
	}

	stateOf(id: Advance): StepState {
		const state = this.parts.state();
		if (state?.known.has(id)) return "done";
		if (state?.running?.advance === id) return "run";
		if (!this.parts.built.includes(id)) return "later";
		const answer = state?.answers[id];
		if (answer === "excluded") return "shut";
		return answer === "earlierStep" ? "locked" : "open";
	}

	/** Of a way, how many of its steps are known. */
	knownOf(way: AdvanceRules["way"]): number {
		return ADVANCES.filter(
			(id) => this.rules.advances[id].way === way && this.knows(id),
		).length;
	}

	/** Every step is known or shut out. */
	get isComplete(): boolean {
		return ADVANCES.every((id) => {
			const { alternative } = this.rules.advances[id];
			return (
				this.knows(id) || (alternative !== null && this.knows(alternative))
			);
		});
	}

	/** The one reason why a step cannot be begun, or `null`. */
	blockOf(id: Advance): string | null {
		const state = this.parts.state();
		if (this.stateOf(id) === "later") return t("research.why.later");
		const { alternative, step } = this.rules.advances[id];
		switch (state?.answers[id]) {
			case "ok":
				return null;
			case "excluded":
				return alternative
					? t("research.why.excluded", {
							what: t(`research.${alternative}.what`),
						})
					: t("reason.excluded");
			case "earlierStep":
				return t("research.why.earlierStep", { step: step - 1 });
			case "needsScriptorium":
				return t(this.desk ? "research.desk.site" : "reason.needsScriptorium");
			case "researchRunning":
				return state.running
					? t("research.why.running", {
							at: t(`research.${state.running.advance}.at`),
						})
					: t("reason.researchRunning");
			case "notEnoughGoods": {
				const missing = this.missingCoins(id);
				return missing === null
					? t("reason.notEnoughGoods")
					: `${missing.replace(/\.$/, "")}.`;
			}
			default:
				return t(`reason.${state?.answers[id] ?? "needsScriptorium"}`);
		}
	}

	private missingCoins(id: Advance): string | null {
		const player = this.parts.player();
		const { coins } = this.rules.advances[id];
		if (!player) return null;
		if (coins - player.goods.coins === 1) {
			return t("build.missingOne", { goods: t("research.coinsOne") });
		}
		return goodsBlock(player.goods, { ...NOTHING, coins });
	}

	/** Price of a scriptorium in words, while there is none. */
	get deskCost(): string | null {
		const [plan] = this.rules.buildings;
		return this.desk || this.hasDesk || !plan ? null : goodsInWords(plan.cost);
	}

	/** Coins that remain after the start of a step that can be begun. */
	coinsAfter(id: Advance): number | null {
		const player = this.parts.player();
		if (!player || this.blockOf(id) !== null) return null;
		return player.goods.coins - this.rules.advances[id].coins;
	}

	/** Begins the step in the preview. What is in the way stands above the button. */
	begin(): void {
		const { chosen } = this;
		if (this.isAsking || this.blockOf(chosen) !== null) return;
		this.isAsking = true;
		void this.parts
			.send({ kind: "research", a: ADVANCES.indexOf(chosen) })
			.finally(() => {
				this.isAsking = false;
			});
	}
}

const NOTHING: Goods = { wood: 0, stone: 0, iron: 0, food: 0, coins: 0 };
