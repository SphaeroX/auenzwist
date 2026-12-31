/** Way through the pages: start, loading, match, end. */
import { t } from "../i18n";
import { KeyBindings } from "../input/bindings";
import { KEY_IDS, RESEARCH_KEY_IDS } from "../input/keys";
import { WorldInput } from "../input/world-input";
import { download, fileName, pickFile, readFile } from "../saves/file";
import { SaveKeeper } from "../saves/keeper";
import { SaveList } from "../saves/list";
import { LoadRefused, takeUp } from "../saves/load";
import {
	AUTO_ID,
	createSaveStore,
	type SavedMatch,
	type SaveStore,
} from "../saves/store";
import type { MatchView } from "../saves/view";
import { createSimClient } from "../sim/client";
import {
	COMPUTER,
	type MatchSetup,
	type ProvingSimClient,
	type SiegeSimClient,
	STANDARD_HOUSES,
	type Ways,
} from "../sim/protocol";
import { createAudioRoom } from "../sound/audio-room";
import { createBattleSound } from "../sound/battle-sound";
import { createMusic } from "../sound/music";
import { SoundSettings } from "../sound/sound-settings";
import { createWorldView } from "../world/create-view";
import type { QualityMemory } from "../world/quality";
import { finishSlowly } from "../world/steps";
import type { WorldView } from "../world/view";
import { GraphicsSettings } from "./graphics-settings";
import { drawFoe, settled } from "./houses";
import { Hud, landSteps } from "./hud";
import { Match } from "./match";
import { type PageOptions, readPageOptions } from "./page-options";
import { fetchFolkSigns, fetchPlaceSigns } from "./parts/build-bar";
import { BUILT_ADVANCES } from "./research";
import { holderOf } from "./rights";
import {
	failedScreen,
	loadingScreen,
	provingScreen,
	randomSeed,
	SMALL_LAND,
	type StartSaves,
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
/** At most this much of a match is lost when its page goes. */
const PREPARE_MS = 2000;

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
		land: options.land ?? remembered.land,
		showsKeys: false,
		showsSettings: false,
	};
	const settings = new KeySettings(
		new KeyBindings(storage, [...KEY_IDS, ...RESEARCH_KEY_IDS]),
		new SoundSettings(storage),
		new GraphicsSettings(storage),
	);
	const qualityMemory: QualityMemory = {};
	let stopMatch: (() => void) | null = null;
	const store = createSaveStore();
	const list = new SaveList(store);
	let isAtStart = false;
	/** Set while a match is played again. */
	let cancelProof: (() => void) | null = null;

	const show = (nodes: VNode[]) => {
		stopMatch?.();
		stopMatch = null;
		isAtStart = false;
		cancelProof = null;
		patch(root, nodes);
	};

	const showStart = () => {
		show(startScreen(state, { change, play, saves }, settings));
		isAtStart = true;
	};
	/** Back from a match or from the way there; it may have left a save. */
	const goHome = () => {
		showStart();
		focusFirst(root);
		void list.refresh();
	};
	list.onChange = () => {
		if (isAtStart) showStart();
	};
	const saves: StartSaves = {
		list,
		open: () => {
			list.open();
			focusFirst(root);
		},
		close: () => {
			list.close();
			focusOpener(root, "saves");
		},
		load: (save) => void takeUpSave(save),
		loadFile: () => void loadFile(),
		toFile: ({ houses, tick, data }) =>
			download(fileName(houses.own, tick), data),
		ask: (save) => {
			const before = list.asked;
			list.ask(save);
			if (save) focusFirst(root);
			else if (before) focusDelete(root, before);
		},
		remove: () => void list.remove().then(() => focusFirst(root)),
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

	const play = () => {
		const {
			seed,
			difficulty,
			land = SMALL_LAND,
			house = STANDARD_HOUSES.own,
			foe = STANDARD_HOUSES.foe,
		} = state;
		const houses = { own: house, foe: drawFoe(house, foe) };
		const setup = { seed, difficulty, land, houses, research: true };
		void begin(startOf(setup), () => {
			state.seed = randomSeed();
			play();
		});
	};
	const startOf = (setup: MatchSetup): Opening => ({
		start: (sim) => sim.start({ ...setup, tempo: options.tempo }),
		guide: state.guide,
	});

	/** A loaded match is followed by one like it, not by the one chosen on the start page. */
	const playLike = (setup: MatchSetup | undefined) => {
		if (!setup) return play();
		const next = { ...setup, seed: randomSeed() };
		void begin(startOf(next), () => playLike(next));
	};

	const takeUpData = (
		data: Int32Array,
		/** `null` for a file. */
		save: SavedMatch | null,
	) => {
		list.close();
		const opening: Opening = {
			start: (sim, onProof) =>
				takeUp(sim, data, {
					isFile: save === null,
					tempo: options.tempo,
					onProof,
				}),
			guide: false,
			loaded: {
				view: save?.view ?? null,
				auto: save?.id === AUTO_ID ? save : null,
			},
		};
		return begin(opening, playLike).catch((error) => {
			if (!(error instanceof LoadRefused)) throw error;
			showStart();
			list.fail(save?.id ?? null, error.trouble, save ?? undefined);
			focusFirst(root);
		});
	};
	const takeUpSave = async (save: SavedMatch) => {
		const latest = await list.latest(save);
		// Pressed twice, or something else was begun meanwhile.
		if (!isAtStart) return;
		if (latest) return takeUpData(latest.data, latest);
		// It ended in another tab, so there is nothing to go on with.
		showStart();
		focusFirst(root);
	};
	const loadFile = async () => {
		const file = await pickFile();
		// The dialog of the system may have stayed open over something else.
		if (!file || !isAtStart) return;
		const data = await readFile(file);
		if (data) return takeUpData(data, null);
		list.fail(null, "notASave");
	};

	/** Rejects only with `LoadRefused`. */
	const begin = async (
		opening: Opening,
		again: (setup: MatchSetup | undefined) => void,
	) => {
		const loading = new AbortController();
		const { signal } = loading;
		const sim = createSimClient();
		const cancel = () => {
			loading.abort();
			sim.dispose();
			goHome();
		};
		const fail = (text: string, details: string) =>
			show(failedScreen(text, details, goHome));
		show(loadingScreen(cancel));
		try {
			const started = await opening.start(sim, () => {
				show(provingScreen(cancel));
				cancelProof = cancel;
				focusFirst(root);
			});
			if (cancelProof) show(loadingScreen(cancel));
			const stop = await runMatch(
				root,
				sim,
				started,
				opening,
				store,
				settings,
				qualityMemory,
				options,
				signal,
				{
					again: () => again(started.setup),
					home: goHome,
					unsupported: () =>
						show(unsupportedScreen(() => void begin(opening, again))),
					failed: fail,
				},
			);
			// After a cancel another match may be running already.
			if (!signal.aborted) stopMatch = stop;
		} catch (error) {
			if (signal.aborted) return;
			sim.dispose();
			if (error instanceof LoadRefused) throw error;
			fail(t("failed.text"), String(error));
		}
	};

	window.addEventListener("keydown", ({ code }) => {
		const isBack = code === "Escape" || code === "Backspace";
		if (!isBack) return;
		if (cancelProof) cancelProof();
		else if (openWindow()) change({ showsKeys: false, showsSettings: false });
		else if (list.asked) saves.ask(null);
		else if (list.isOpen) saves.close();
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
	document.addEventListener("visibilitychange", () => {
		// Another tab may have gone on with a match.
		if (!document.hidden && isAtStart) void list.refresh();
	});
	showStart();
	void list.refresh();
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

/** Back to the button that asked whether a save shall go. */
function focusDelete(root: HTMLElement, { id }: SavedMatch): void {
	root.querySelector<HTMLElement>(`[data-deletes="${id}"]`)?.focus();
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

type Started = Awaited<ReturnType<ProvingSimClient["prove"]>>;

/** How a match comes about. */
interface Opening {
	/** Calls `onProof` before something that takes seconds. */
	start(sim: ProvingSimClient, onProof: () => void): Promise<Started>;
	guide: boolean;
	loaded?: {
		view: MatchView | null;
		/** The save that the game makes by itself, if it came from there. */
		auto: SavedMatch | null;
	};
}

/** Runs one match and returns what ends it. */
async function runMatch(
	root: HTMLElement,
	sim: ProvingSimClient,
	started: Started,
	{ guide, loaded }: Opening,
	store: SaveStore,
	settings: KeySettings,
	qualityMemory: QualityMemory,
	{ wayField = false, townPlan = false }: PageOptions,
	cancelled: AbortSignal,
	exits: MatchExits,
): Promise<(() => void) | null> {
	const { map, definitions, setup } = started;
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
			quality: settings.graphics.quality,
			qualityMemory,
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
		view: loaded?.view,
		isPaused: loaded !== undefined,
		now,
		keys,
		builtAdvances: BUILT_ADVANCES,
		showsWayField: wayField,
		showsTownPlan: townPlan,
	});
	const room = createAudioRoom(
		() => settings.sound.isOn,
		() => settings.sound.isMusicOn,
	);
	const sound = createBattleSound(settings.sound, room);
	const music = createMusic(settings.sound, room, setup?.seed ?? 0);
	const stopSnapshots = sim.onSnapshot((snapshot) => {
		world.setSnapshot(snapshot, now());
		sound.hear(snapshot, world.camera());
		music.foeHoldsAllRights = holderOf(snapshot.rights) === COMPUTER;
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
	const keeper =
		setup &&
		new SaveKeeper({
			sim,
			match,
			store,
			setup,
			ownsAuto: Boolean(loaded?.auto),
			...(loaded?.auto && { resumed: loaded.auto }),
			leave: exits.home,
			download,
		});
	match.saving = keeper ?? null;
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
			if (document.hidden) keeper?.hide();
			else keeper?.show();
			// No picture is drawn any more that would silence it.
			music.update(match.isHalted, now());
		},
		{ signal },
	);
	// When the page goes, the worker does not answer any more.
	const preparing = setInterval(() => void keeper?.prepare(), PREPARE_MS);
	window.addEventListener("pagehide", () => keeper?.go(), { signal });
	// After a click with the mouse the keys belong to the world again.
	layer.addEventListener(
		"click",
		(event) => {
			const isWindow = ["Z7", "Z8", "Z9"].includes(match.state);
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
		clearInterval(preparing);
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
