/**
 * Shows the 3D view with invented states. Parameters: `path=webgpu|webgl2`,
 * `quality=low|medium|high|auto`, `x`, `y`, `zoom`, `angle`, `marks=1`, `allowed=1`, `razed=<id>`, `burning=<id>`, `castle=4|8` (edge in tiles), `crowd=<figures>`.
 */

import { STANDARD_HOUSES } from "../../src/sim/protocol";
import { createWorldView } from "../../src/world/create-view";
import type { Quality, WorldView } from "../../src/world/view";
import { createMap, createSnapshot, definitions } from "./world-scene";

declare global {
	interface Window {
		world?: WorldView;
		worldErrors: string[];
		worldStartMs?: number;
	}
}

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
const canvas = document.querySelector("canvas") as HTMLCanvasElement;
const path = query.get("path");
const crowd = number("crowd", 0);
const razed = number("razed", 0);
const burning = number("burning", 0);

const started = performance.now();
const view = await createWorldView({
	canvas,
	map: createMap(),
	definitions,
	houses: STANDARD_HOUSES,
	quality: (query.get("quality") ?? "auto") as Quality | "auto",
	...(path === "webgpu" || path === "webgl2" ? { path } : {}),
	onError: fail,
});
window.worldStartMs = performance.now() - started;

view.lookAt(number("x", 33), number("y", 44), true);
view.rotate((number("angle", 0) * Math.PI) / 180);
view.zoom(number("zoom", 0.45) - view.camera().zoom);
if (query.get("marks") === "1") {
	const allowed = query.get("allowed") === "1";
	view.setSelection({ buildings: [5], squads: [1, 3] });
	view.setPreview({
		building: "house",
		x: allowed ? 35 : 41,
		y: allowed ? 49 : 47,
		rotation: 0,
		allowed,
	});
	view.setCrosshair({ x: 34.5, y: 50.5 });
	view.showOrder(37.5, 51.5, "move");
}
let tick = 0;
const step = (): void => {
	tick++;
	const snapshot = createSnapshot(tick, crowd);
	// The building `razed` falls after two seconds.
	if (tick > 20) {
		snapshot.buildings = snapshot.buildings.filter(({ id }) => id !== razed);
	}
	for (const building of snapshot.buildings) {
		if (building.id === burning) building.hp = building.maxHp * 0.2;
	}
	view.setSnapshot(snapshot, performance.now());
};
step();
setInterval(step, 100);
window.addEventListener("resize", () => view.resize());

let last = 0;
const loop = (now: number): void => {
	if (query.get("marks") === "1" && now - last > 900) {
		last = now;
		view.showOrder(37.5, 52, "move");
		view.showOrder(56, 48.6, "attack");
	}
	view.render(now);
	requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
window.world = view;
