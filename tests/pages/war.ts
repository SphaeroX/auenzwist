/**
 * Shows all kinds of troops with invented states. Parameters: `path`, `quality`, `x`, `y`,
 * `zoom`, `angle` as on `world.html`, `act=stand|walk|fight|fall`, `pace` in tiles per second,
 * `battle=<men>` for two armies against each other of the first `kinds=<n>`, `only=<troop id>`.
 */

import {
	ACTIVITIES,
	ALL_TROOPS,
	type House,
	type Snapshot,
	type SquadState,
	STANDARD_HOUSES,
	UNITS_PER_TILE,
} from "../../src/sim/protocol";
import { createWorldView } from "../../src/world/create-view";
import type { Quality } from "../../src/world/view";
import { createMap, createSnapshot, definitions } from "./world-scene";

window.worldErrors = [];
const fail = (message: string): void => {
	window.worldErrors.push(message);
	console.error(message);
};
window.addEventListener("error", ({ message }) => fail(message));
window.addEventListener("unhandledrejection", ({ reason }) =>
	fail(String(reason?.stack ?? reason)),
);

const query = new URLSearchParams(location.search);
const number = (name: string, fallback: number): number =>
	Number(query.get(name) ?? fallback);
const path = query.get("path");
const act = query.get("act") ?? "stand";
const pace = number("pace", 0.9);
const battle = number("battle", 0);
const only = number("only", -1);
const kinds = number("kinds", 6);
const [X, Y] = [30, 47];

const view = await createWorldView({
	canvas: document.querySelector("canvas") as HTMLCanvasElement,
	map: createMap(),
	definitions,
	quality: (query.get("quality") ?? "high") as Quality | "auto",
	houses: {
		own: (query.get("house") ?? STANDARD_HOUSES.own) as House,
		foe: (query.get("foe") ?? STANDARD_HOUSES.foe) as House,
	},
	...(path === "webgpu" || path === "webgl2" ? { path } : {}),
	onError: fail,
});
view.lookAt(number("x", X), number("y", Y), true);
view.rotate((number("angle", 0) * Math.PI) / 180);
view.zoom(number("zoom", 1) - view.camera().zoom);

const activityOf = (kind: string): number =>
	ACTIVITIES.indexOf(
		act === "fight"
			? kind === "archer"
				? "shoot"
				: "fight"
			: act === "walk"
				? "walk"
				: "stand",
	);

function createWar(tick: number): Snapshot {
	const figures: number[] = [];
	const squads: SquadState[] = [];
	const add = (
		id: number,
		owner: number,
		troop: number,
		x: number,
		y: number,
		heading: number,
		activity: number,
		squad: number,
	) =>
		figures.push(
			id,
			owner,
			troop,
			Math.round(x * UNITS_PER_TILE),
			Math.round(y * UNITS_PER_TILE),
			heading,
			activity,
			-1,
			squad,
		);
	const base = createSnapshot(tick);
	const walked = act === "walk" ? (tick * pace) / 10 : 0;
	if (battle > 0) {
		for (let i = 0; i < battle; i++) {
			const side = i % 2;
			const n = i >> 1;
			const troop = Math.floor(n / 10) % kinds;
			const kind = ALL_TROOPS[troop] ?? "";
			const back = 0.35 + Math.floor(n / 40) * 0.55;
			const x = X + (side ? back : -back) + (n % 3) * 0.08;
			const y = Y - 9 + (n % 40) * 0.45;
			const isFront = n < 120;
			const activity = isFront || kind === "archer" ? activityOf(kind) : 0;
			add(1000 + i, side, troop, x, y, side ? 768 : 256, activity, -1);
		}
	} else {
		for (const [troop, kind] of ALL_TROOPS.entries()) {
			if (only >= 0 && troop !== only) continue;
			if (act === "fall" && tick > 20) break;
			const count = kind === "mountedKnight" ? 4 : 6;
			for (let i = 0; i < count; i++) {
				const wide = kind === "mountedKnight" ? 0.62 : 0.36;
				const x =
					X + (only >= 0 ? 0 : (troop - 2.5) * 1.75) + ((i % 3) - 1) * wide;
				const y = Y - Math.floor(i / 3) * wide * 1.4 + (walked % 6);
				const owner = number("owner", 0);
				add(
					troop * 100 + i + 1,
					owner,
					troop,
					x,
					y,
					number("heading", 40),
					activityOf(kind),
					troop + 1,
				);
			}
			if (query.get("signs") !== "1") continue;
			squads.push({
				...(base.squads[0] as SquadState),
				id: troop + 1,
				owner: troop % 2,
				kind,
				x: X + (troop - 2.5) * 1.75,
				y: Y + (walked % 6),
				health: 1,
			});
		}
	}
	const fallen = act === "fall" && tick > 20 ? 100 : 0;
	return {
		...base,
		players: [
			{ fallen } as Snapshot["players"][number],
			{ fallen } as Snapshot["players"][number],
		],
		buildings: [],
		squads,
		figures: Int32Array.from(figures),
		figureCount: figures.length / 9,
		projectileCount: 0,
		projectiles: new Int32Array(),
		war: {
			squads: new Map(
				squads.map(({ id }) => [
					id,
					{
						flees: id === 3,
						isHigher: id === 1,
						isLower: false,
						works: false,
						isArmed: false,
						groundMeters: 1,
					},
				]),
			),
			arrows: new Int32Array(),
			arrowCount: 0,
		},
	};
}

let tick = 0;
const step = () => view.setSnapshot(createWar(++tick), performance.now());
step();
setInterval(step, 100);
const loop = (now: number): void => {
	view.render(now);
	requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
window.world = view;
