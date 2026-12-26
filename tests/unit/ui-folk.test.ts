/** Why the mood is as it is, in words: the shown reasons always add up to the shown mood. */
import { describe, expect, it } from "vitest";
import {
	type BuildingKind,
	type BuildingState,
	CAUSES,
	type FolkState,
	type PlayerState,
} from "../../src/sim/protocol";
import { moodView } from "../../src/ui/folk";
import {
	folkDefinitions,
	folkSnapshot,
	moodOf,
	parts,
} from "../support/folk-state";
import { building, castles } from "../support/state";

const standing = (...kinds: BuildingKind[]) =>
	kinds.map((kind, i) => building({ id: 20 + i, kind }));

function view(
	state: Partial<FolkState>,
	more: {
		player?: Partial<PlayerState>;
		buildings?: BuildingState[];
	} = {},
) {
	const { buildings = [], player = {} } = more;
	const shown = moodView(
		folkSnapshot(state, { player, buildings: [...castles, ...buildings] }),
		folkDefinitions,
	);
	if (!shown) throw new Error("no view");
	return shown;
}

const sumOf = ({ base, rows, rest }: ReturnType<typeof view>) =>
	rows.reduce((sum, { amount }) => sum + amount, base + (rest?.amount ?? 0));

describe("reasons of the mood", () => {
	it("names the three strongest and adds the others up", () => {
		const shown = view({
			parts: parts({ variety: 20, supplies: 6, tavern: 8, feast: 6, water: 2 }),
			onTable: ["fish", "vegetables", "cheese"],
		});
		expect(shown.rows).toEqual([
			{ text: "Fisch, Gemüse und Käse", amount: 20 },
			{ text: "Die Schenke ist offen", amount: 8 },
			{ text: "Volle Vorräte", amount: 6 },
		]);
		expect(shown.rest).toEqual({ text: "Übriges: Fest und Wasser", amount: 8 });
		expect(shown.total).toBe(92);
		expect(sumOf(shown)).toBe(92);
	});

	it("adds up for every mixture of parts", () => {
		let seed = 7;
		const next = (limit: number) => {
			seed = (seed * 1103515245 + 12345) % 2147483648;
			return seed % (limit + 1);
		};
		const LIMITS = [-35, 20, 6, -10, -5, 6, 8, 6];
		for (let round = 0; round < 300; round++) {
			const some = Object.fromEntries(
				CAUSES.map((cause, i) => {
					const limit = LIMITS[i] ?? 0;
					return [cause, Math.sign(limit) * next(Math.abs(limit))];
				}),
			) as FolkState["parts"];
			const shown = view({ parts: some });
			expect(shown.total).toBe(moodOf(some));
			expect(sumOf(shown)).toBe(shown.total);
			expect(shown.rows.length).toBeLessThanOrEqual(3);
			expect(shown.rows.every(({ amount }) => amount !== 0)).toBe(true);
		}
	});

	it("tells what else there is if everybody eats the same", () => {
		const shown = view(
			{
				parts: parts({ tavern: 8, beds: -4 }),
				onTable: ["fish"],
			},
			{ player: { residents: 24, housing: 20 } },
		);
		expect(shown.rows).toEqual([
			{ text: "Die Schenke ist offen", amount: 8 },
			{ text: "4 Leute ohne Bett", amount: -4 },
			{ text: "Immer dasselbe Essen", amount: 0 },
		]);
		expect(shown.rest).toBeNull();
		expect(sumOf(shown)).toBe(54);
	});

	it("does not claim what is over while its part still fades", () => {
		const shown = view({
			parts: parts({ variety: 9, beds: -3 }),
			wanted: parts(),
			onTable: ["fish"],
		});
		expect(shown.rows.map(({ text }) => text)).toEqual([
			"Abwechslung beim Essen",
			"Zu wenig Betten",
		]);
	});

	it("speaks of one person without a bed", () => {
		const shown = view(
			{ parts: parts({ beds: -1 }) },
			{ player: { residents: 21, housing: 20 } },
		);
		expect(shown.rows[0]?.text).toBe("1 Mensch ohne Bett");
	});
});

describe("words around the reasons", () => {
	it("judge the mood and tell where it goes", () => {
		const falling = view({
			parts: parts({ hunger: -20 }),
			wanted: parts({ hunger: -31 }),
		});
		expect(falling.verdict).toBe("Dein Volk ist unzufrieden.");
		expect(falling.trend).toBe("Die Stimmung sinkt auf 19 %.");
		const rising = view({
			parts: parts({ variety: 10 }),
			wanted: parts({ variety: 20, tavern: 8 }),
		});
		expect(rising.verdict).toBe("Dein Volk ist zufrieden.");
		expect(rising.trend).toBe("Die Stimmung steigt auf 78 %.");
		expect(view({}).trend).toBeNull();
		expect(view({}).verdict).toBe("Dein Volk ist unentschlossen.");
	});

	it.each([
		["loyal", "Nur die Treuesten bleiben.", true],
		["restless", "Bewohner wollen fortziehen.", true],
		["leaving", "Bewohner ziehen fort.", true],
		["wavering", "Niemand zieht zu. Ab 45 % kommen wieder Leute.", false],
		["hungry", "Niemand zieht zu, solange dein Volk hungert.", false],
		["threatened", "Niemand zieht zu, solange Feinde im Land sind.", false],
		["full", "Niemand zieht zu, alle Betten sind belegt.", false],
		["arriving", "Neue Bewohner ziehen zu. 6 Betten sind frei.", false],
	] as const)("tell of coming and going: %s", (movement, text, isBad) => {
		const player = { residents: 14, housing: 20 };
		expect(view({ movement }, { player }).movement).toEqual({ text, isBad });
	});

	it("tell of a single free bed", () => {
		const player = { residents: 19, housing: 20 };
		expect(view({}, { player }).movement.text).toBe(
			"Neue Bewohner ziehen zu. 1 Bett ist frei.",
		);
	});
});

describe("needs", () => {
	const rates = (...args: Parameters<typeof view>) =>
		view(...args).needs.map(({ rate, note }) => `${rate}: ${note}`);

	it("are good with everything", () => {
		expect(
			rates({
				parts: parts({ tavern: 8, feast: 6 }),
				onTable: ["fish", "vegetables"],
			}),
		).toEqual([
			"good: 2 Speisen",
			"good: Bett und Wasser",
			"good: Schenke, Fest",
		]);
	});

	it("are fair with a part of it", () => {
		expect(
			rates({ parts: parts({ tavern: 8 }), onTable: ["fish"], dryHomes: 2 }),
		).toEqual(["fair: nur Fisch", "fair: Wasser fehlt", "fair: nur Schenke"]);
		expect(rates({ parts: parts({ feast: 6 }), castleStock: 30 })).toEqual([
			"fair: nur Burgvorrat",
			"good: Bett und Wasser",
			"fair: nur Fest",
		]);
	});

	it("are poor without", () => {
		expect(
			rates(
				{ parts: parts({ hunger: -10 }) },
				{ player: { residents: 24, housing: 20 } },
			),
		).toEqual(["poor: Hunger", "poor: 4 ohne Bett", "poor: kein Treffpunkt"]);
	});
});

describe("what helps", () => {
	const both = standing("fisher", "garden");
	const help = (...args: Parameters<typeof view>) => view(...args).help;
	const varied = { onTable: ["fish", "vegetables"] as const };

	it("begins with the hunger", () => {
		const hungry = { parts: parts({ hunger: -9 }) };
		expect(help(hungry)).toBe(
			"Stille zuerst den Hunger. Baue einen Fischer oder einen Garten.",
		);
		const empty = both.map((one) => ({ ...one, workers: 0 }));
		expect(help({ ...hungry, missingWorkers: 6 }, { buildings: empty })).toBe(
			"Stille zuerst den Hunger. Gib Fischer und Garten Vorrang.",
		);
	});

	it("goes on with beds, unless enough are being built", () => {
		const player = { residents: 24, housing: 20 };
		const text = "Baue ein Wohnhaus. 4 Leute haben kein Bett.";
		expect(help({}, { player })).toBe(text);
		const site = building({ id: 30, kind: "house", progress: 0.4 });
		expect(help({}, { player, buildings: [site] })).not.toBe(text);
	});

	it("goes on with a second dish and the tavern", () => {
		const fisher = standing("fisher");
		expect(help({ onTable: ["fish"] }, { buildings: fisher })).toBe(
			"Baue einen Garten. Er bringt eine zweite Speise.",
		);
		const garden = standing("garden");
		expect(help({ onTable: ["vegetables"] }, { buildings: garden })).toBe(
			"Baue einen Fischer. Er bringt eine zweite Speise.",
		);
		expect(help({ castleStock: 50 })).toBe(
			"Baue einen Fischer oder einen Garten.",
		);
		expect(help(varied, { buildings: both })).toBe("Baue eine Schenke.");
		const closed = building({
			id: 40,
			kind: "tavern",
			workers: 0,
			maxWorkers: 1,
		});
		expect(help(varied, { buildings: [...both, closed] })).toBe(
			"Gib der Schenke Vorrang. Dort fehlt ein Wirt.",
		);
	});

	it("goes on with water, cheese and the green", () => {
		const some = [
			...both,
			...standing("tavern").map((b) => ({ ...b, id: 31 })),
		];
		const plus = (kind: BuildingKind, id: number, progress = 1) =>
			building({ id, kind, progress });
		const state = { ...varied, parts: parts({ tavern: 8 }) };
		expect(help({ ...state, dryHomes: 3 }, { buildings: some })).toBe(
			"Baue einen Brunnen. 3 Häuser haben kein Wasser.",
		);
		expect(help({ ...state, dryHomes: 1 }, { buildings: some })).toBe(
			"Baue einen Brunnen. 1 Haus hat kein Wasser.",
		);
		some.push(plus("well", 32));
		expect(help({ ...state, dryHomes: 3 }, { buildings: some })).toBe(
			"Baue noch einen Brunnen. 3 Häuser haben kein Wasser.",
		);
		const digging = [...some, plus("well", 33, 0.2)];
		expect(help({ ...state, dryHomes: 3 }, { buildings: digging })).toBe(
			"Baue eine Käserei. Sie bringt eine dritte Speise.",
		);
		some.push(plus("dairy", 34));
		expect(help(state, { buildings: some })).toBe("Baue eine Festwiese.");
		some.push(plus("green", 35));
		const feast = { effectTicks: 0, pauseTicks: 0, cost: 3, missingFood: 18 };
		expect(help({ ...state, feast }, { buildings: some })).toBe(
			"Lege mehr Nahrung zurück, dann gibt es ein Fest.",
		);
		expect(help(state, { buildings: some })).toBe("Für dein Volk ist gesorgt.");
	});

	it("does not count what the opponent has", () => {
		const theirs = both.map((one) => ({ ...one, owner: 1 }));
		expect(help({ onTable: ["fish"] }, { buildings: theirs })).not.toBe(
			"Baue eine Schenke.",
		);
	});
});

it("shows nothing without a simulation that tells reasons", () => {
	const { folk: _, ...plain } = folkSnapshot({});
	expect(moodView(plain, folkDefinitions)).toBeNull();
});
