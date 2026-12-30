/** Way through the pages: start, loading, match, end. */
import { t } from "../i18n";
import { KeyBindings } from "../input/bindings";
import { WorldInput } from "../input/world-input";
import { createSimClient } from "../sim/client";
import {
	type SiegeSimClient,
	STANDARD_HOUSES,
	type Ways,
} from "../sim/protocol";
import { createAudioRoom } from "../sound/audio-room";
import { createBattleSound } from "../sound/battle-sound";
import { createMusic } from "../sound/music";
import { SoundSettings } from "../sound/sound-settings";
import { createWorldView } from "../world/create-view";
import { finishSlowly } from "../world/steps";
import type { WorldView } from "../world/view";
import { drawFoe, settled } from "./houses";
import { Hud, landSteps } from "./hud";
import { Match } from "./match";
import { type PageOptions, readPageOptions } from "./page-options";
import { fetchFolkSigns, fetchPlaceSigns } from "./parts/build-bar";
import {
	failedScreen,
	loadingScreen,
	randomSeed,
	SMALL_LAND,
	type StartState,
	startScreen,
	unsupportedScreen,
} from "./screens";
import { KeySettings } from "./settings";
import {
	chosenStart,
	type Remembered,
	readStart,
	saveStart,
} from "./start-settings";
import { patch, type VNode } from "./vdom";

const QUIET_FOCUS = "ui-quiet-focus";
/** Longer gaps, for example after a hidden tab, do not make the camera leap. */
const LONGEST_FRAME_MS = 100;

/** Asked anew each time: some browsers refuse even to look at the storage. */
const storage = {
	getItem: (name: string) => localStorage.getItem(name),
	setItem: (name: string, text: string) => localStorage.setItem(name, text),
};

/** Chromium tells what the keys write; the others keep the German signs. */
async function readLayout(keys: KeyBindings): Promise<void> {
	const { keyboard } = navigator as Navigator & {
		keyboard?: { getLayoutMap?(): Promise<ReadonlyMap<string, string>> };
	};
	try {
		keys.layout = (await keyboard?.getLayoutMap?.()) ?? null;
	} catch {
		// Not allowed inside a foreign page.
	}
}

export function startApp(root: HTMLElement): void {
	const options = readPageOptions(location.search);
	let remembered = readStart(storage);
	const state: StartState & Remembered = {
		...remembered,
		...settled(
			options.house ?? remembered.house,
			options.foe ?? remembered.foe,
		),
		seed: options.seed ?? randomSeed(),
		land: options.land,
		showsKeys: false,
		showsSettings: false,
	};
	const settings = new KeySettings(
		new KeyBindings(storage),
		new SoundSettings(storage),
	);
	let stopMatch: (() => void) | null = null;

	const show = (nodes: VNode[]) => {
		stopMatch?.();
		stopMatch = null;
		patch(root, nodes);
	};

	const showStart = () => {
		show(startScreen(state, { change, play }, settings));
	};
	const openWindow = () =>
		state.showsKeys ? "keys" : state.showsSettings ? "settings" : null;
	const change = (part: Partial<StartState>) => {
		const before = openWindow();
		Object.assign(state, part);
		remembered = chosenStart(remembered, state, part);
		saveStart(storage, remembered);
		const now = openWindow();
		if (before === "settings" && !now) settings.close();
		showStart();
		if (now && now !== before) focusFirst(root);
		else if (before && !now) focusOpener(root, before);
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
			const stop = await runMatch(root, sim, state, settings, options, signal, {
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
		const isBack = code === "Escape" || code === "Backspace";
		if (isBack && openWindow()) {
			change({ showsKeys: false, showsSettings: false });
		}
	});
	// Before everything else: while a new key is recorded, no key does what it usually does.
	window.addEventListener(
		"keydown",
		(event) => {
			root.classList.remove(QUIET_FOCUS);
			if (settings.keyDown(event)) event.stopImmediatePropagation();
		},
		{ capture: true },
	);
	window.addEventListener(
		"pointerdown",
		({ target }) => {
			const isRow =
				target instanceof Element && target.closest("[data-listening]");
			if (!isRow) settings.stopListening();
		},
		{ capture: true },
	);
	window.addEventListener("blur", () => settings.stopListening());
	const redraw = () => {
		if (openWindow()) showStart();
	};
	settings.onChange = redraw;
	const updateLayout = () => void readLayout(settings.keys).then(redraw);
	window.addEventListener("focus", updateLayout);
	updateLayout();
	showStart();
	root.classList.add(QUIET_FOCUS);
	focusFirst(root);
}

function focusFirst(root: HTMLElement): void {
	const wanted = [...root.querySelectorAll<HTMLElement>("[data-autofocus]")];
	wanted.at(-1)?.focus({ preventScroll: true });
}

/** Back to the button that opened a window. */
function focusOpener(root: HTMLElement, name: string): void {
	root.querySelector<HTMLElement>(`[data-opens="${name}"]`)?.focus();
}

/** The ways come right behind the answer to the start. */
function firstWays(sim: SiegeSimClient): Promise<Ways> {
	return new Promise((resolve, reject) => {
		const stop = sim.onWays((ways) => {
			resolve(ways);
			queueMicrotask(() => stop());
		});
		sim.onFailure((message) => reject(new Error(message)));
	});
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
	sim: SiegeSimClient,
	{
		seed,
		difficulty,
		guide,
		land = SMALL_LAND,
		house = STANDARD_HOUSES.own,
		foe = STANDARD_HOUSES.foe,
	}: StartState,
	settings: KeySettings,
	{ tempo, wayField = false, townPlan = false }: PageOptions,
	cancelled: AbortSignal,
	exits: MatchExits,
): Promise<(() => void) | null> {
	const started = await sim.start({
		seed,
		difficulty,
		tempo,
		land,
		houses: { own: house, foe: drawFoe(house, foe) },
	});
	const { map, definitions } = started;
	// Of the answer, not of the choice: a loaded match brings its own.
	const houses = started.houses ?? STANDARD_HOUSES;
	if (cancelled.aborted) return null;
	const { trails } = await firstWays(sim);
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
			houses,
			quality: "auto",
			trails,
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

	fetchPlaceSigns();
	fetchFolkSigns();
	const drawn = cancelled.aborted
		? null
		: await finishSlowly(landSteps(map, houses));
	if (!drawn || cancelled.aborted) {
		world.dispose();
		stage.remove();
		return null;
	}

	const now = () => performance.now();
	const { keys } = settings;
	const match = new Match({
		sim,
		world,
		map,
		definitions,
		houses,
		guide,
		now,
		keys,
		showsWayField: wayField,
		showsTownPlan: townPlan,
	});
	const room = createAudioRoom(
		() => settings.sound.isOn,
		() => settings.sound.isMusicOn,
	);
	const sound = createBattleSound(settings.sound, room);
	const music = createMusic(settings.sound, room, seed);
	const stopSnapshots = sim.onSnapshot((snapshot) => {
		world.setSnapshot(snapshot, now());
		sound.hear(snapshot, world.camera());
		music.hear(snapshot, now());
	});
	const stopWays = sim.onWays((ways) => world.setWays?.(ways));
	const stopWalls = sim.onWalls((walls) => {
		world.setWalls?.(walls);
		sound.hearWalls(walls);
	});
	const stopSiege = sim.onSiege((siege) => {
		world.setSiege?.(siege);
		sound.hearSiege(siege);
	});
	sim.onFailure((message) => exits.failed(t("failed.text"), message));
	const hud = new Hud(layer, canvas, match, world, drawn, settings, exits);
	const input = new WorldInput(canvas, match, world);
	const listeners = new AbortController();
	const { signal } = listeners;
	const resized = new ResizeObserver(() => world.resize());
	resized.observe(canvas);
	document.addEventListener(
		"visibilitychange",
		() => {
			match.setHidden(document.hidden);
			// No picture is drawn any more that would silence it.
			music.update(match.isHalted, now());
		},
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
		music.update(match.isHalted, time);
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
		sound.dispose();
		music.dispose();
		stopWays();
		stopWalls();
		stopSiege();
		match.dispose();
		sim.dispose();
		world.dispose();
		stage.remove();
	};
}
