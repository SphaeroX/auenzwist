/** A match in which carpenters work at a long palisade beside the castle of the player. */
import { readFileSync } from "node:fs";
import { decodeLinePlan, decodeMap } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { COMMANDS, LINES, tileOperand } from "../../src/sim/protocol";

export async function siteOfCarpenters(seed: number): Promise<number[]> {
	const engine = await loadEngine(readFileSync("src/sim/generated/sim.wasm"));
	const land = { size: 128, seats: 2 } as const;
	engine.create(seed, 0, land, { own: "binsenfurt", foe: "sturmhut" });
	const { castles } = decodeMap(engine.map(), engine.places());
	const castle = castles[0] ?? { x: 0, y: 0 };
	const palisade = LINES.indexOf("palisade");
	const { buildLine } = COMMANDS;
	for (let y = castle.y + 7; y < castle.y + 20; y++) {
		for (let x = castle.x - 12; x < castle.x + 8; x++) {
			const from = tileOperand({ x, y });
			const to = tileOperand({ x: x + 11, y });
			const plan = decodeLinePlan(engine.planLine(0, palisade, from, to));
			if (plan.reason !== "ok" || plan.cost.wood < 40) continue;
			const answer = engine.command(0, buildLine, palisade, from, to, 0);
			if (answer === 0) return [...engine.save()];
		}
	}
	throw new Error("no place for a palisade");
}
