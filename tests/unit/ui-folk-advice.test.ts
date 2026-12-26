/** Advice, places and hints about the people that must fit what is really going on. */
import { beforeEach, describe, expect, it } from "vitest";
import {
	type BuildingKind,
	type BuildingState,
	CAUSES,
	type FolkState,
	type PlayerState,
} from "../../src/sim/protocol";
import { moodView } from "../../src/ui/folk";
import { Match } from "../../src/ui/match";
import { buildBand } from "../../src/ui/parts/build-bar";
import { header } from "../../src/ui/parts/header";
import { moodPanel } from "../../src/ui/parts/mood-panel";
import { textOf, type VNode } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { folkDefinitions, folkSnapshot, parts } from "../support/folk-state";
import { building, castles, createMap, goods } from "../support/state";

const every = (node: VNode | string): VNode[] =>
	typeof node === "string" ? [] : [node, ...node.children.flatMap(every)];

function help(
	state: Partial<FolkState>,
	kinds: (BuildingKind | Partial<BuildingState>)[] = [],
	player: Partial<PlayerState> = {},
): string | undefined {
	const buildings = kinds.map((some, i) =>
		building({
			id: 20 + i,
			output: 0,
			...(typeof some === "string" ? { kind: some } : some),
		}),
	);
	const shown = folkSnapshot(state, {
		player,
		buildings: [...castles, ...buildings],
	});
	return moodView(shown, folkDefinitions)?.help;
}

describe("advice while people starve", () => {
	const hungry = { parts: parts({ hunger: -9 }) };

	it("does not ask for what is being built already", () => {
		const site = (kind: BuildingKind) => ({ kind, progress: 0.4 });
		expect(help(hungry, [site("garden")])).toBe(
			"Der Garten wird gebaut. Bald gibt es Gemüse.",
		);
		expect(help(hungry, [site("fisher")])).toBe(
			"Der Fischer wird gebaut. Bald gibt es Fisch.",
		);
		expect(help(hungry, ["garden", site("dairy")])).toBe(
			"Die Käserei wird gebaut. Bald gibt es Käse.",
		);
	});

	it("tells that the food is on its way once enough is made", () => {
		const garden = { kind: "garden", output: 14 } as const;
		expect(help(hungry, [garden], { foodUse: 12 })).toBe(
			"Neue Nahrung ist unterwegs. Der Hunger lässt bald nach.",
		);
	});

	it("names what is missing as long as it is not enough", () => {
		const add = (...kinds: BuildingKind[]) =>
			help(
				hungry,
				kinds.map((kind) => ({ kind, output: 5 })),
				{ foodUse: 40 },
			);
		expect(add("garden")).toBe(
			"Es reicht noch nicht für alle. Baue dazu einen Fischer.",
		);
		expect(add("fisher")).toBe(
			"Es reicht noch nicht für alle. Baue dazu einen Garten.",
		);
		expect(add("fisher", "garden")).toBe(
			"Es reicht noch nicht für alle. Baue dazu eine Käserei.",
		);
		expect(add("fisher", "garden", "dairy")).toBe(
			"Es reicht noch nicht für alle. Baue noch einen Garten.",
		);
	});

	it("sends soldiers home if they are most of those who eat", () => {
		const both = ["fisher", "garden"] as const;
		const army = { residents: 78, housing: 80, soldiers: 72, foodUse: 47 };
		const text =
			"Führe einen Trupp zur Burg und entlasse ihn. Soldaten essen mit.";
		expect(help(hungry, [...both], army)).toBe(text);
		expect(help(hungry, [...both], { ...army, soldiers: 30 })).not.toBe(text);
		// Without any food place even the few who are left would starve.
		expect(help(hungry, [], army)).not.toBe(text);
	});
});

describe("advice in a town that lacks nothing", () => {
	const all = ["fisher", "garden", "dairy", "tavern", "well", "green"] as const;
	const content = {
		parts: parts({ tavern: 8, feast: 6 }),
		onTable: ["fish", "vegetables", "cheese"],
		movement: "full",
	} as const;
	const full = { residents: 22, housing: 22 };

	it("is a house if nobody finds a bed any more", () => {
		const text = "Baue ein Wohnhaus, dann ziehen neue Bewohner zu.";
		expect(help(content, [...all], full)).toBe(text);
		const site = { kind: "house", progress: 0.3 } as const;
		expect(help(content, [...all, site], full)).toBe(
			"Für dein Volk ist gesorgt.",
		);
	});
});

it("warns that people without a bed will leave", () => {
	const shown = moodView(
		folkSnapshot(
			{ movement: "homeless" },
			{ player: { residents: 30, housing: 22 } },
		),
		folkDefinitions,
	);
	expect(shown?.movement).toEqual({
		text: "Wer kein Bett hat, zieht bald fort.",
		isBad: true,
	});
});

it("does not speak of a well where only the castle gives water", () => {
	const shown = moodView(
		folkSnapshot({ parts: parts({ water: 6 }) }),
		folkDefinitions,
	);
	expect(shown?.rows).toEqual([{ text: "Wasser für dein Volk", amount: 6 }]);
});

describe("in a match", () => {
	let sim: FakeSim;
	let match: Match;
	const own = goods({ wood: 200, stone: 100, coins: 50 });

	beforeEach(() => {
		sim = new FakeSim();
		match = new Match({
			sim,
			world: new FakeWorld(),
			map: createMap(),
			definitions: folkDefinitions,
			guide: false,
			now: () => 0,
		});
	});

	/** Houses by their middle; the preview begins below the camera, its middle at 12, 62. */
	const houseAt = (id: number, x: number, y: number) =>
		building({ id, kind: "house", x: x - 1, y: y - 1 });
	const [near, other] = [houseAt(30, 21, 62), houseAt(31, 12, 70)];

	async function wordsFor(
		kind: "well" | "green",
		{
			buildings = [],
			served = [],
			isOnWay = false,
		}: {
			buildings?: BuildingState[];
			served?: number[];
			isOnWay?: boolean;
		},
	) {
		const homes = new Map(
			buildings
				.filter((one) => one.kind === "house")
				.map(({ id }) => [id, { residents: 8, hasWater: served.includes(id) }]),
		);
		sim.send({
			...folkSnapshot(
				{},
				{
					player: { goods: own },
					homes,
					buildings: [...castles, ...buildings],
				},
			),
		});
		if (isOnWay) {
			Object.defineProperty(match, "isPreviewOnWay", {
				get: () => true,
				configurable: true,
			});
		}
		match.act("openBuild");
		match.chooseBuilding(kind);
		await Promise.resolve();
		await Promise.resolve();
		const status = every(buildBand(match)).find(
			({ attributes }) => attributes.role === "status",
		);
		const sign = status && every(status).find(({ tag }) => tag === "img");
		const file = String(sign?.attributes.src).replace(/^.*\//, "");
		return [status && textOf(status), file];
	}

	it("names the houses a well on a way serves", async () => {
		const buildings = [near, other];
		expect(await wordsFor("well", { buildings, isOnWay: true })).toEqual([
			"Wasser für 2 Häuser, verbaut aber einen Weg.",
			"success.svg",
		]);
		match.act("closeBuild");
		const one = { buildings: [near], isOnWay: true };
		expect((await wordsFor("well", one))[0]).toBe(
			"Wasser für 1 Haus, verbaut aber einen Weg.",
		);
	});

	it("warns of a useless well before it speaks of the way", async () => {
		expect(await wordsFor("well", { isOnWay: true })).toEqual([
			"Guter Platz, aber kein Haus in der Nähe.",
			"warning.svg",
		]);
	});

	it("says that one green is enough also on a way", async () => {
		const green = building({ id: 40, kind: "green", x: 30, y: 60 });
		const words = await wordsFor("green", {
			buildings: [green],
			isOnWay: true,
		});
		expect(words[0]).toBe(
			"Verbaut einen Weg. Eine Festwiese genügt für den Ort.",
		);
	});

	it("counts only houses that have no water yet", async () => {
		const buildings = [near, other];
		expect((await wordsFor("well", { buildings, served: [30] }))[0]).toBe(
			"Guter Platz, Wasser für 1 Haus.",
		);
		match.act("closeBuild");
		expect(await wordsFor("well", { buildings, served: [30, 31] })).toEqual([
			"Hier ist schon für Wasser gesorgt.",
			"warning.svg",
		]);
	});

	it("counts a well that is being built as well", async () => {
		const well = building({
			id: 50,
			kind: "well",
			x: 21,
			y: 65,
			progress: 0.2,
		});
		const words = await wordsFor("well", { buildings: [near, well] });
		expect(words[0]).toBe("Hier ist schon für Wasser gesorgt.");
	});

	it("gives the same reasons in the hint as in the window", () => {
		sim.send(
			folkSnapshot({
				parts: parts({
					variety: 14,
					tavern: 8,
					water: 6,
					feast: 6,
					losses: -5,
				}),
				onTable: ["fish", "vegetables"],
			}),
		);
		const [button] = every(header(match)).filter(
			({ attributes }) => attributes["data-opens"] === "mood",
		);
		const item = every(header(match)).find(
			({ tag, children }) =>
				tag === "li" &&
				every(children[0] ?? "").some(
					({ attributes }) => attributes["data-opens"] === "mood",
				),
		);
		expect(button).toBeDefined();
		const rows = every(item as VNode).filter(
			({ attributes }) => attributes["data-good"] !== undefined,
		);
		expect(
			rows.map((row) => [textOf(row), row.attributes["data-good"]]),
		).toEqual([
			["Fisch und Gemüse", "true"],
			["Die Schenke ist offen", "true"],
			["Wasser für dein Volk", "true"],
			["Übriges: Fest und Trauer", "true"],
		]);
		expect(CAUSES).toHaveLength(8);
	});

	it("warns once when people lose their beds", () => {
		sim.send(folkSnapshot({ movement: "arriving" }));
		expect(match.news.current(0)).toBeNull();
		sim.send(folkSnapshot({ movement: "homeless" }));
		sim.send(folkSnapshot({ movement: "homeless" }));
		expect(match.news.current(0)).toMatchObject({
			tone: "warning",
			text: "Wer kein Bett hat, zieht bald fort.",
		});
	});

	it("makes the window shorter while the build bar is open", () => {
		sim.send(folkSnapshot({}));
		const isShort = () =>
			String(moodPanel(match)?.attributes.class).includes("ui-mood--above");
		expect(isShort()).toBe(false);
		match.act("openBuild");
		expect(isShort()).toBe(true);
		match.chooseBuilding("well");
		expect(isShort()).toBe(true);
		match.act("closeBuild");
		expect(isShort()).toBe(false);
	});
});
