import { describe, expect, it } from "vitest";
import type { Engine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	COMMANDS,
	type FromWorker,
	HUMAN,
	SNAPSHOT_HEADER,
} from "../../src/sim/protocol";

function setup(reason = 0) {
	const calls: string[] = [];
	let tick = 0;
	let winner = -1;
	const engine: Engine = {
		create: (seed, difficulty) => calls.push(`new ${seed} ${difficulty}`),
		map: () => Int32Array.of(1),
		definitions: () => Int32Array.of(2),
		command: (...args) => {
			calls.push(`command ${args.join(" ")}`);
			return reason;
		},
		canPlace: (...args) => {
			calls.push(`place ${args.join(" ")}`);
			return reason;
		},
		tick: () => {
			tick += 1;
		},
		snapshot: () => {
			const data = new Int32Array(SNAPSHOT_HEADER.length);
			data[SNAPSHOT_HEADER.tick] = tick;
			data[SNAPSHOT_HEADER.winner] = winner;
			return data;
		},
	};
	const sent: FromWorker[] = [];
	const host = new SimHost(engine, (message) => sent.push(message));
	const ticks = () =>
		sent.flatMap((m) =>
			m.type === "snapshot" ? [m.data[SNAPSHOT_HEADER.tick]] : [],
		);
	return {
		host,
		calls,
		sent,
		ticks,
		end: () => {
			winner = 0;
		},
	};
}

describe("SimHost", () => {
	it("starts paused with map, definitions and the first snapshot", () => {
		const { host, calls, sent, ticks } = setup();
		host.receive({ type: "start", seed: 42, difficulty: "hard" });
		expect(calls).toEqual(["new 42 2"]);
		expect(sent.map((m) => m.type)).toEqual(["started", "snapshot"]);
		host.wake(0);
		host.wake(1000);
		expect(ticks()).toEqual([0]);
	});

	it("steps with the chosen speed and sends one snapshot per wake", () => {
		const { host, ticks } = setup();
		host.receive({ type: "start", seed: 1, difficulty: "easy" });
		host.wake(0);
		host.receive({ type: "speed", speed: "normal" });
		host.wake(200);
		host.wake(210);
		host.wake(300);
		expect(ticks()).toEqual([0, 2, 3]);
	});

	it("runs faster when the match starts with a higher tempo", () => {
		const { host, ticks } = setup();
		host.receive({ type: "start", seed: 1, difficulty: "easy", tempo: 4 });
		host.wake(0);
		host.receive({ type: "speed", speed: "normal" });
		host.wake(100);
		expect(ticks()).toEqual([0, 4]);
	});

	it("answers commands for the human and shows the effect in the pause", () => {
		const { host, calls, sent, ticks } = setup(10);
		host.receive({ type: "start", seed: 1, difficulty: "easy" });
		host.receive({
			type: "command",
			request: 5,
			command: { kind: "build", a: 2, b: 3, c: 4 },
		});
		expect(calls.at(-1)).toBe(`command ${HUMAN} ${COMMANDS.build} 2 3 4 0`);
		expect(sent).toContainEqual({
			type: "answer",
			request: 5,
			reason: "notEnoughGoods",
		});
		expect(ticks()).toEqual([0, 0]);
	});

	// The page drew "Der Weg ist im Bau." beside the wood from before the order.
	it("sends the new numbers before the answer to a command that is carried out", () => {
		const { host, sent } = setup();
		host.receive({ type: "start", seed: 1, difficulty: "easy" });
		sent.length = 0;
		const command = { kind: "buildLine", a: 0, b: 1, c: 2 } as const;
		host.receive({ type: "command", request: 5, command });
		expect(sent.map(({ type }) => type)).toEqual(["snapshot", "answer"]);
	});

	it("answers whether a building can stand somewhere", () => {
		const { host, calls, sent } = setup();
		host.receive({ type: "start", seed: 1, difficulty: "easy" });
		host.receive({
			type: "canPlace",
			request: 6,
			building: "fisher",
			x: 1,
			y: 2,
			rotation: 3,
		});
		expect(calls.at(-1)).toBe(`place ${HUMAN} 5 1 2 3`);
		expect(sent.at(-1)).toEqual({ type: "answer", request: 6, reason: "ok" });
	});

	it("stands still after the end of the match", () => {
		const { host, ticks, end } = setup();
		host.receive({ type: "start", seed: 1, difficulty: "easy" });
		host.receive({ type: "speed", speed: "normal" });
		host.wake(0);
		end();
		host.wake(100);
		host.wake(200);
		expect(ticks()).toEqual([0, 1]);
	});

	it("reports a crash once instead of repeating it", () => {
		const { host, sent } = setup();
		host.receive({ type: "start", seed: 1, difficulty: "easy" });
		host.receive({ type: "speed", speed: "normal" });
		host.wake(0);
		(host as unknown as { engine: Engine }).engine.tick = () => {
			throw new Error("unreachable");
		};
		host.wake(100);
		host.wake(200);
		expect(sent.filter((m) => m.type === "failed")).toEqual([
			{ type: "failed", message: "unreachable" },
		]);
	});
});
