/**
 * Shows walls with invented states. Parameters: `path`, `quality`, `x`, `y`, `zoom`, `angle` as on
 * `world.html`, `show=course|stages|wood|plan|fall|many|none`, `men=1` puts archers on the crown,
 * `count=<pieces>` for `many`, `battle=<men>` lets two armies fight beside it.
 */

import {
	ACTIVITIES,
	ALL_TROOPS,
	type House,
	type Snapshot,
	STANDARD_HOUSES,
	UNITS_PER_TILE,
	type WallPart,
	type WallPiece,
	type WallStage,
} from "../../src/sim/protocol";
import { createWorldView } from "../../src/world/create-view";
import type { LinePreview, Quality } from "../../src/world/view";
import { piece, wallsOf } from "../support/wall-fakes";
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
const what = query.get("show") ?? "course";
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

const pieces: WallPiece[] = [];
const add = (
	x: number,
	y: number,
	part: WallPart = "wall",
	rest: Partial<WallPiece> = {},
) => {
	const id = 5000 + pieces.length;
	const place = Math.floor(number("line", 1));
	pieces.push(piece({ id, x, y, part, line: place, ...rest }));
};
const walls = () => wallsOf({ pieces, menOnTop: new Set(men) });
const men: number[] = [];
let line: LinePreview | null = null;

if (what === "course") {
	for (let x = -6; x <= 5; x++) {
		const part = x === -1 ? "gate" : x === 5 ? "tower" : ("wall" as WallPart);
		const stairs = x === -4 || x === 2 ? (["north"] as const) : [];
		add(X + x, Y, part, { stairs });
	}
	for (let y = 1; y < 6; y++) add(X + 5, Y - y);
	for (let y = 1; y < 5; y++) add(X - 6, Y - y);
	for (let i = 0; i < 5; i++) {
		add(X - 7 - i, Y - 4 - i);
		add(X - 7 - i, Y - 5 - i);
	}
}
if (what === "stages") {
	const stages: WallStage[] = ["intact", "damaged", "brittle"];
	for (const [i, stage] of stages.entries()) {
		add(X - 5 + i * 3, Y, "wall", { stage });
		add(X - 4 + i * 3, Y, "wall", { stage: "intact" });
		add(X - 3 + i * 3, Y, "tower", { stage });
	}
	add(X + 4, Y);
	add(X + 5, Y, "gate", { stage: "brittle", state: "shut" });
	add(X + 6, Y);
	add(X + 7, Y, "wall", { isUp: false, readyTick: 40 });
	add(X + 8, Y, "wall", { isUp: false, readyTick: 200 });
}
if (what === "wood") {
	const stages: WallStage[] = ["intact", "damaged", "brittle"];
	for (let x = -6; x <= 6; x++) {
		const part = x === 0 ? "palisadeGate" : "palisade";
		add(X + x, Y, part, { stage: stages[Math.max(0, x - 1) >> 1] ?? "intact" });
	}
	for (let y = 1; y < 5; y++) add(X - 6, Y - y, "palisade");
}
if (what === "plan") {
	for (let x = -7; x <= -3; x++) add(X + x, Y);
	const kind = query.get("kind") === "palisade" ? "palisade" : "wall";
	const isAllowed = query.get("blocked") !== "1";
	const tiles = [-2, -1, 0, 1, 2, 3, 4].map((x) => ({
		x: X + x,
		y: Y,
		spot: x > 2 && !isAllowed ? ("blocked" as const) : ("new" as const),
	}));
	line = {
		tiles,
		isAllowed,
		kind,
		isWarned: query.get("warned") === "1",
		ends: [
			{ x: X - 2, y: Y, isActive: false, look: "rest" },
			{ x: X + 4, y: Y, isActive: true, look: "rest" },
		],
	};
	view.setWallPart?.({ x: X - 5, y: Y, part: "tower", isAllowed: true });
}
if (what === "fall") for (let x = -5; x <= 5; x++) add(X + x, Y);
if (what === "many") {
	// Rings around each other, as a player who builds much.
	const count = number("count", 500);
	for (let ring = 0; pieces.length < count; ring++) {
		const half = 7 + ring * 3;
		for (let i = -half; i <= half && pieces.length < count; i++) {
			const part = (at: number): WallPart =>
				at === 0 ? "gate" : Math.abs(at) === half ? "tower" : "wall";
			for (const [x, y, kind] of [
				[i, -half, part(i)],
				[i, half, part(i)],
				[-half, i, Math.abs(i) === half ? null : part(i)],
				[half, i, Math.abs(i) === half ? null : part(i)],
			] as const) {
				const stairs = i % 6 === 2 ? (["south"] as const) : [];
				if (kind) add(X + 10 + x, Y - 5 + y, kind, { stairs });
			}
		}
	}
	pieces.length = Math.min(pieces.length, count);
}
if (query.get("men") === "1") {
	for (const { x } of pieces.filter(({ y }) => y === Y)) {
		for (let i = 0; i < 4; i++) men.push((x << 8) + i);
	}
}

function scene(tick: number): Snapshot {
	const base = createSnapshot(tick);
	const figures: number[] = [];
	const put = (
		id: number,
		owner: number,
		troop: number,
		x: number,
		y: number,
		heading: number,
		activity: "stand" | "shoot" | "fight",
	) =>
		figures.push(
			id,
			owner,
			troop,
			Math.round(x * UNITS_PER_TILE),
			Math.round(y * UNITS_PER_TILE),
			heading,
			ACTIVITIES.indexOf(activity),
			-1,
			-1,
		);
	const spots = [
		[-0.25, -0.2],
		[0.25, 0.2],
		[-0.25, 0.2],
		[0.25, -0.2],
	] as const;
	for (const [i, id] of men.entries()) {
		const [dx, dy] = spots[i % 4] as readonly [number, number];
		put(id, 0, 1, (id >> 8) + 0.5 + dx, Y + 0.5 + dy, 0, "shoot");
	}
	const battle = number("battle", 0);
	for (let i = 0; i < battle; i++) {
		const side = i % 2;
		const n = i >> 1;
		const troop = Math.floor(n / 10) % ALL_TROOPS.length;
		const back = 0.35 + Math.floor(n / 40) * 0.55;
		put(
			1e6 + i,
			side,
			troop,
			X + (side ? back : -back) + (n % 3) * 0.08,
			Y - 9 + (n % 40) * 0.45,
			side ? 768 : 256,
			"fight",
		);
	}
	return {
		...base,
		buildings: query.get("buildings") === "1" ? base.buildings : [],
		squads: [],
		figures: Int32Array.from(figures),
		figureCount: figures.length / 9,
		projectileCount: 0,
		projectiles: new Int32Array(),
	};
}

let tick = 0;
const step = () => view.setSnapshot(scene(++tick), performance.now());
step();
if (what !== "none") view.setWalls?.(walls());
view.setLine?.(line);
if (query.get("chosen")) {
	view.setSelection({ buildings: [], squads: [], walls: [5001, 5002, 5003] });
	view.setHover?.({ type: "wall", id: 5011 });
}
if (what === "fall") {
	setTimeout(
		() => {
			const [fallen] = pieces.splice(5, 1);
			view.setWalls?.({
				...walls(),
				rubble: fallen ? [{ x: fallen.x, y: fallen.y }] : [],
			});
		},
		number("after", 500),
	);
}
// Sites stand still, or every picture would show another height.
const grown = what === "stages" ? 10 : Number.POSITIVE_INFINITY;
setInterval(() => {
	if (tick < grown) step();
}, 100);
const loop = (now: number): void => {
	view.render(now);
	requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
window.world = view;
