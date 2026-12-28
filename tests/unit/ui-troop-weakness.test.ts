/** Every card of the barracks names all kinds that beat its own, not only the first one. */
import { describe, expect, it } from "vitest";
import { ALL_TROOPS } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { buildingPanel } from "../../src/ui/parts/building-panel";
import { STRONG_AGAINST, weakAgainst } from "../../src/ui/troops";
import { textOf } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { buttonIn, every } from "../support/match-pages";
import { building, castles, createMap, snapshot } from "../support/state";
import { warDefinitions } from "../support/war-state";

const { troops } = warDefinitions.war;

describe("who beats a kind", () => {
	it("is told as the fights in docs/demo.md went", () => {
		const names = Object.fromEntries(
			troops.map((troop) => [troop.kind, weakAgainst(troop)]),
		);
		expect(names).toEqual({
			spearman: ["shieldBearer"],
			archer: ["mountedKnight", "shieldBearer"],
			footKnight: ["spearman", "archer"],
			sapper: ["archer", "mountedKnight"],
			shieldBearer: ["footKnight", "mountedKnight"],
			mountedKnight: ["spearman"],
		});
	});

	it("begins with the best answer and mirrors the strong side", () => {
		for (const troop of troops) {
			const weak = weakAgainst(troop);
			expect(weak[0]).toBe(troop.counter);
			for (const kind of ALL_TROOPS) {
				expect(weak.includes(kind)).toBe(
					STRONG_AGAINST[kind].includes(troop.kind),
				);
			}
		}
	});

	it("stands on the card, in its name and in its picture", () => {
		const sim = new FakeSim();
		const match = new Match({
			sim,
			world: new FakeWorld(),
			map: createMap(),
			definitions: warDefinitions,
			guide: false,
			now: () => 0,
		});
		const barracks = building({ id: 10, kind: "barracks" });
		sim.send(snapshot({ buildings: [...castles, barracks] }));
		const card = () =>
			buttonIn(buildingPanel(match, barracks), /^Ritter zu Fuß: /);
		expect(card().attributes["aria-label"]).toContain(
			"schwach gegen Spießknechte, Bogenschützen.",
		);
		match.touchTroop("footKnight");
		const about = every(buildingPanel(match, barracks)).find(
			({ attributes }) => attributes.class === "azs-war-about",
		);
		expect(about && textOf(about)).toContain("Bogenschützen");
	});
});
