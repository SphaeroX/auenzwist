/** Way through the pages: start, loading, match, end. */
import { t } from "../i18n";
import { WorldInput } from "../input/world-input";
import { createSimClient } from "../sim/client";
import { DIFFICULTIES, type SimClient } from "../sim/protocol";
import { createWorldView } from "../world/create-view";
import type { WorldView } from "../world/view";
import { Hud } from "./hud";
import { Match } from "./match";
import { readPageOptions } from "./page-options";
import {
	failedScreen,
	loadingScreen,
	randomSeed,
	type StartState,
	startScreen,
	unsupportedScreen,
} from "./screens";
import { patch, type VNode } from "./vdom";

const SETTINGS = "auenzwist.start";
const QUIET_FOCUS = "ui-quiet-focus";
/** Longer gaps, for example after a hidden tab, do not make the camera leap. */
const LONGEST_FRAME_MS = 100;

function loadSettings(): Pick<StartState, "difficulty" | "guide"> {
	try {
		const stored = JSON.parse(localStorage.getItem(SETTINGS) ?? "{}");
		return {
			difficulty:
				DIFFICULTIES.find((name) => name === stored.difficulty) ?? "easy",
			guide: stored.guide !== false,
		};
	} catch {
		return { difficulty: "easy", guide: true };
	}
}

function saveSettings({ difficulty, guide }: StartState): void {
	try {
		localStorage.setItem(SETTINGS, JSON.stringify({ difficulty, guide }));
	} catch {
		// Without storage the choice just lasts until the page is closed.
	}
}

export function startApp(root: HTMLElement): void {
	const options = readPageOptions(location.search);
	const state: StartState = {
		...loadSettings(),
		seed: options.seed ?? randomSeed(),
		showsKeys: false,
	};
	let stopMatch: (() => void) | null = null;

	const show = (nodes: VNode[]) => {
		stopMatch?.();
		stopMatch = null;
		patch(root, nodes);
	};

	const showStart = () => {
		show(startScreen(state, { change, play }));
	};
	const change = (part: Partial<StartState>) => {
		const hadKeys = state.showsKeys;
		Object.assign(state, part);
		saveSettings(state);
		showStart();
		if (state.showsKeys !== hadKeys) focusFirst(root);
	};

	const play = async () => {
		const loading = new AbortController();
		const { signal } = loading;
		const sim = createSimClient();
		const cancel = () => {
			loading.abort();
			sim.dispose();
			showStart();
			focusFirst(root);
		};
		show(loadingScreen(cancel));
		try {
			const stop = await runMatch(root, sim, state, options.tempo, signal, {
				again: () => {
					state.seed = randomSeed();
					void play();
				},
				home: showStart,
				unsupported: () => show(unsupportedScreen(() => void play())),
				failed: (text, details) => show(failedScreen(text, details, showStart)),
			});
			// After a cancel another match may be running already.
			if (!signal.aborted) stopMatch = stop;
		} catch (error) {
			if (signal.aborted) return;
			sim.dispose();
			show(failedScreen(t("failed.text"), String(error), showStart));
		}
	};

	window.addEventListener("keydown", ({ code }) => {
		root.classList.remove(QUIET_FOCUS);
		if (code === "Escape" && state.showsKeys) change({ showsKeys: false });
	});
	showStart();
	root.classList.add(QUIET_FOCUS);
	focusFirst(root);
}

function focusFirst(root: HTMLElement): void {
	const wanted = [...root.querySelectorAll<HTMLElement>("[data-autofocus]")];
	wanted.at(-1)?.focus({ preventScroll: true });
}

interface MatchExits {
	again(): void;
	home(): void;
	unsupported(): void;
	failed(text: string, details: string): void;
}

/** Runs one match and returns what ends it. */
async function runMatch(
	root: HTMLElement,
	sim: SimClient,
	{ seed, difficulty, guide }: StartState,
	tempo: number | undefined,
	cancelled: AbortSignal,
	exits: MatchExits,
): Promise<(() => void) | null> {
	const { map, definitions } = await sim.start({ seed, difficulty, tempo });
	if (cancelled.aborted) return null;

	const stage = document.createElement("div");
	stage.className = "azs-desk azs-desk--play ui-page";
	const canvas = document.createElement("canvas");
	canvas.className = "ui-world";
	canvas.tabIndex = 0;
	canvas.setAttribute("aria-label", t("app.name"));
	const layer = document.createElement("div");
	layer.className = "ui-layer";
	stage.append(canvas, layer);
	// Behind the loading page, so the size is known and nothing flashes.
	root.prepend(stage);

	let world: WorldView;
	try {
		world = await createWorldView({
			canvas,
			map,
			definitions,
			quality: "auto",
			onError: (message) => {
				if (!cancelled.aborted) exits.failed(t("failed.graphics"), message);
			},
		});
	} catch (error) {
		stage.remove();
		if (cancelled.aborted) return null;
		console.warn(error);
		sim.dispose();
		exits.unsupported();
		return null;
	}

	if (cancelled.aborted) {
		world.dispose();
		stage.remove();
		return null;
	}

	const now = () => performance.now();
	const match = new Match({ sim, world, map, definitions, guide, now });
	const stopSnapshots = sim.onSnapshot((snapshot) =>
		world.setSnapshot(snapshot, now()),
	);
	sim.onFailure((message) => exits.failed(t("failed.text"), message));
	const hud = new Hud(layer, canvas, match, world, exits);
	const input = new WorldInput(canvas, match, world);
	const listeners = new AbortController();
	const { signal } = listeners;
	const resized = new ResizeObserver(() => world.resize());
	resized.observe(canvas);
	document.addEventListener(
		"visibilitychange",
		() => match.setHidden(document.hidden),
		{ signal },
	);
	// After a click with the mouse the keys belong to the world again.
	layer.addEventListener(
		"click",
		(event) => {
			const isWindow = match.state === "Z7" || match.state === "Z9";
			if (event.detail > 0 && !isWindow) canvas.focus();
		},
		{ signal },
	);

	match.showCastle(true);
	let last = now();
	let request = 0;
	const frame = () => {
		request = requestAnimationFrame(frame);
		const time = now();
		input.update(time, Math.min(LONGEST_FRAME_MS, time - last) / 1000);
		last = time;
		world.render(time);
		hud.render(time);
	};
	for (const page of root.querySelectorAll(":scope > .azs-menu")) page.remove();
	frame();
	canvas.focus();

	return () => {
		cancelAnimationFrame(request);
		listeners.abort();
		resized.disconnect();
		input.dispose();
		stopSnapshots();
		match.dispose();
		sim.dispose();
		world.dispose();
		stage.remove();
	};
}
