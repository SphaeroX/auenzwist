/** Puts the 3D view together. */

import { Camera } from "@babylonjs/core/Cameras/camera";
import { FloatingOriginCurrentScene } from "@babylonjs/core/Materials/floatingOriginMatrixOverrides";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Scene } from "@babylonjs/core/scene";
import type {
	Siege,
	Snapshot,
	StandingBuilding,
	StandingKind,
	Tile,
	Walls,
} from "../sim/protocol";
import { litKeeps } from "./bastions";
import { baseHeight, facing } from "./building-look";
import { bystanders, hasResidents, undisturbed, visitors } from "./bystanders";
import { CameraRig, FIELD_OF_VIEW } from "./camera-rig";
import { createCrowd } from "./crowd";
import { createCrown } from "./crown";
import { isLate } from "./draw-order";
import { FigureTracker } from "./figure-tracker";
import { createGraphics } from "./graphics";
import { restsOf } from "./grates";
import { groundOf } from "./ground";
import { groundPixelsFor, groundSteps } from "./ground-paint";
import { createLand } from "./land";
import { createLighting } from "./lighting";
import { createLineView } from "./line-view";
import { createMarks } from "./marks";
import { createMoatView } from "./moat-view";
import { pickAt, pickSquadsIn } from "./picking";
import {
	FrameClock,
	governorFor,
	QUALITY_SETTINGS,
	renderSize,
} from "./quality";
import { createRafts, raftPlaces } from "./rafts";
import { createScenery } from "./scenery-view";
import { createSiegeView } from "./siege-view";
import { createSprites } from "./sprites";
import { staplePlaces } from "./staple-piles";
import { breathe, finishSlowly } from "./steps";
import { createStructures } from "./structures";
import {
	createSurfaceMaterial,
	createSurfaceTexture,
} from "./surface-material";
import { layerSteps } from "./surface-textures";
import { createTraders, festivePlaces, wagonPlaces } from "./traders";
import type { CreateWorldView, WorldView } from "./view";
import { createWallView } from "./wall-view";
import { drawHidden, WARM_BUILDINGS } from "./warm-up";
import { createWayFieldView } from "./way-field";
import { adoptTrails } from "./ways";

/** Camera with a view matrix from outside instead of position and target. */
class PoseCamera extends Camera {
	private readonly view = Matrix.Identity();
	private moved = true;

	setView(matrix: Float32Array): void {
		Matrix.FromArrayToRef(matrix, 0, this.view);
		this.moved = true;
	}

	override _isSynchronizedViewMatrix(): boolean {
		return !this.moved;
	}

	override _getViewMatrix(): Matrix {
		this.moved = false;
		return this.view;
	}
}

/** Pixels per side of every surface. */
const LAYER_SIZE = 512;

const EMPTY: Snapshot = {
	tick: 0,
	winner: null,
	feudTick: null,
	players: [],
	buildings: [],
	squads: [],
	figures: new Int32Array(0),
	figureCount: 0,
	projectiles: new Int32Array(0),
	projectileCount: 0,
	events: [],
};

/** Tells whether walls stand elsewhere than before. */
const tilesOf = ({ pieces, rubble }: Walls): string =>
	[...pieces, ...rubble].map(({ x, y }) => `${x} ${y}`).join();

/**
 * Babylon remembers the scene drawn last. With it the whole world would stay in memory until
 * the next one is drawn. Out here, because a function inside a view would hold that view.
 */
const noScene = () => undefined;

export const createWorldView: CreateWorldView = async ({
	canvas,
	map,
	definitions,
	houses,
	quality: wanted,
	qualityMemory = {},
	path: forced,
	trails,
	onError,
}) => {
	const { engine, path, gpu } = await createGraphics(
		canvas,
		// Some parts, like smooth edges, cannot change later.
		wanted === "auto" ? (qualityMemory.governor?.quality ?? wanted) : wanted,
		forced,
		onError,
	);
	engine.onEffectErrorObservable.add(({ errors }) =>
		onError(`Shader: ${errors}`),
	);
	const governor = governorFor(wanted, gpu, qualityMemory);
	const settings = () => QUALITY_SETTINGS[governor.quality];

	const scene = new Scene(engine);
	scene.useRightHandedSystem = true;
	scene.skipPointerMovePicking = true;
	scene.autoClearDepthAndStencil = true;
	scene.setRenderingOrder(
		0,
		(a, b) => Number(isLate(a.getMesh())) - Number(isLate(b.getMesh())),
	);
	const camera = new PoseCamera("camera", Vector3.Zero(), scene);
	camera.fov = FIELD_OF_VIEW;

	const sizes = new Map<StandingKind, number>(
		[
			...definitions.buildings,
			...(definitions.works?.buildings ?? []),
			...(definitions.research?.buildings ?? []),
		].map(({ kind, size }) => [kind, size]),
	);
	const sizeOf = (kind: StandingKind): number => sizes.get(kind) ?? 2;
	const ground = groundOf(map, sizeOf("castle"));
	if (trails) adoptTrails(ground, sizeOf("castle"), trails);
	const rig = new CameraRig(ground, map);
	await breathe();
	const figures = new FigureTracker();
	const lighting = createLighting(scene, settings());
	const surfaces = createSurfaceTexture(
		scene,
		LAYER_SIZE,
		await finishSlowly(layerSteps(LAYER_SIZE)),
	);
	const matt = createSurfaceMaterial("matt", scene, surfaces, "tone").material;
	await breathe();
	const castleSize = sizeOf("castle");
	const groundPixels = await finishSlowly(
		groundSteps(ground, groundPixelsFor(map, settings()), castleSize),
	);
	await breathe();
	const land = createLand(
		scene,
		ground,
		surfaces,
		matt,
		lighting.shadows,
		({ kind }) => sizeOf(kind),
		castleSize,
		groundPixels,
		trails ?? [],
		settings(),
	);
	await breathe();
	const structures = createStructures(
		scene,
		ground,
		surfaces,
		lighting.shadows,
		sizeOf,
		houses,
	);
	structures.prepare(WARM_BUILDINGS);
	await breathe();
	const scenery = createScenery(
		scene,
		ground,
		matt,
		lighting.shadows,
		({ kind }) => sizeOf(kind),
		castleSize,
		settings(),
	);
	const rafts = createRafts(scene, matt, lighting.shadows, houses);
	const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");
	await breathe();
	const crown = createCrown(ground);
	const crowd = createCrowd(
		scene,
		ground,
		figures,
		crown,
		matt,
		lighting.shadows,
		settings(),
		houses,
	);
	await breathe();
	const sprites = await createSprites(scene, houses);
	const shapeOf = (kind: StandingKind) => ({
		size: sizeOf(kind),
		height: structures.heightOf(kind),
	});
	const marks = createMarks(
		scene,
		ground,
		matt,
		shapeOf,
		structures.baseOf,
		definitions.folk?.wellReachTiles ?? 0,
		crown,
	);

	const lines = createLineView(scene, ground, matt, lighting.shadows, land);

	await breathe();
	const homes = map.castles.map(({ x, y }) => ({
		x: x + castleSize / 2,
		y: y + castleSize / 2,
	}));
	const wallView = createWallView(
		scene,
		ground,
		surfaces,
		matt,
		lighting.shadows,
		homes,
		settings(),
		houses,
	);
	const moatView = createMoatView(scene, ground, surfaces, matt, settings());
	/** Nothing grows on walls and in moats. */
	const clearLand = (): void => {
		const { pieces = [], rubble = [] } = walls ?? {};
		land.setWalls([...pieces, ...rubble, ...moatView.tiles]);
	};
	let walls: Walls | null = null;
	let siege: Siege | null = null;
	await breathe();
	const siegeView = createSiegeView(
		scene,
		ground,
		surfaces,
		matt,
		lighting.shadows,
		homes,
		crown,
		definitions.siege,
		settings(),
	);
	/** A postern stands open only while men of its house go through. */
	wallView.opens = ({ x, y }: Tile) => {
		if (crown.passes(x, y)) return true;
		const owner = walls?.pieces.find(
			(one) => one.x === x && one.y === y,
		)?.owner;
		for (let slot = 0; slot < figures.slots; slot++) {
			if (!figures.alive[slot] || figures.owner[slot] !== owner) continue;
			if ((crown.lift[slot] as number) > 1) continue;
			const dx = (figures.x[slot] as number) - x - 0.5;
			const dy = (figures.y[slot] as number) - y - 0.5;
			if (dx * dx + dy * dy < 0.72) return true;
		}
		return false;
	};

	const wayField = createWayFieldView(ground);

	let people: ReturnType<typeof bystanders> = [];
	let needsPeople = true;
	let snapshot: Snapshot | null = null;
	let previous: Snapshot | null = null;
	let receivedAt = 0;
	let interval = 100;
	const clock = new FrameClock();
	let drawnAt = 0;

	const resize = (): void => {
		const width = canvas.clientWidth || 1;
		const height = canvas.clientHeight || 1;
		const pixels = renderSize(
			governor.quality,
			width,
			height,
			devicePixelRatio,
		);
		engine.setSize(pixels.width, pixels.height);
		rig.setViewport(width, height);
	};
	resize();
	const castle = map.castles[0];
	if (castle) {
		const middle = sizeOf("castle") / 2;
		rig.lookAt(castle.x + middle, castle.y + middle + 1, true);
	}

	const frontOf = ({ kind, x, y, rotation }: StandingBuilding) =>
		facing(ground, kind, x, y, sizeOf(kind), rotation);
	const footOf = ({ kind, x, y }: StandingBuilding) =>
		baseHeight(ground, kind, x, y, sizeOf(kind));

	const traders = createTraders(scene, ground, matt, lighting.shadows, houses, {
		size: sizeOf("market"),
		angleOf: frontOf,
		footOf,
	});

	const draw = (now: number): void => {
		const seconds = now / 1000;
		const { eye } = rig;
		figures.advance(now);
		crown.update(Math.min(0.2, Math.max(0, seconds - drawnAt)), figures);
		drawnAt = seconds;
		for (const layer of Object.values(sprites)) layer.begin(seconds);
		land.show(siegeView.places());
		land.update(eye, seconds, settings());
		scenery.update(eye, seconds, settings(), lessMotion.matches);
		structures.update(eye, now, seconds, sprites, lessMotion.matches);
		const share = Math.min(1, Math.max(0, (now - receivedAt) / interval));
		rafts.update(
			eye,
			seconds,
			raftPlaces(snapshot, previous, share, sizeOf),
			lessMotion.matches,
			staplePlaces(snapshot, sizeOf, frontOf).map((pile) => ({
				...pile,
				height: footOf(pile.landing),
			})),
		);
		traders.update(
			eye,
			seconds,
			wagonPlaces(snapshot, previous, share, sizeOf),
			festivePlaces(snapshot),
			lessMotion.matches,
		);
		const viewHeight = canvas.clientHeight || 1;
		wayField.update(eye, rig.pose(), snapshot?.wayField, sprites.ground);
		// Lines lie below all other signs.
		lines.update({ eye, viewHeight, sprites });
		moatView.update(eye, seconds, lessMotion.matches);
		wallView.update({
			eye,
			now,
			seconds,
			viewHeight,
			sprites,
			settings: settings(),
			isStill: lessMotion.matches,
		});
		siegeView.update(
			{
				eye,
				now,
				seconds,
				viewHeight,
				sprites,
				settings: settings(),
				isStill: lessMotion.matches,
			},
			figures,
		);
		marks.update({
			eye,
			now,
			viewHeight,
			share,
			snapshot,
			previous,
			figures,
			sprites,
		});
		crowd.update(eye, engine.getRenderHeight(), settings(), sprites.ground);
		for (const layer of Object.values(sprites)) layer.upload();
		camera.minZ = eye.near;
		camera.maxZ = eye.far;
		camera.setView(eye.viewMatrix);
		lighting.follow(eye, settings());
		engine.beginFrame();
		scene.render(true, true);
		engine.endFrame();
	};

	const view: WorldView = {
		setSnapshot(next, at) {
			figures.update(next, at);
			if (snapshot) {
				interval +=
					(Math.min(400, Math.max(25, at - receivedAt)) - interval) * 0.25;
			}
			if (!snapshot) needsPeople = !hasResidents(next);
			previous = snapshot;
			snapshot = next;
			receivedAt = at;
			if (structures.setBuildings(next.buildings, at)) {
				land.settle([...next.buildings, ...structures.fallen()]);
				rig.obstacles = structures.obstacles();
				scenery.settle(next.buildings);
				if (needsPeople) {
					people = bystanders(ground, next.buildings, ({ kind }) =>
						sizeOf(kind),
					);
				}
			}
			const guests = visitors(ground, next, ({ kind }) => sizeOf(kind));
			crowd.bystanders = undisturbed([...people, ...guests], next);
			crowd.craft = next.fieldCraft;
			scenery.watch(next);
			land.watch(next);
			const { strongholds } = next;
			const moats = strongholds?.moats ?? [];
			if (moatView.watch(moats, next.tick)) clearLand();
			lines.watch(next.tick, moats);
			wallView.watch(next.tick);
			if (strongholds) wallView.setDrops(restsOf(strongholds), at);
			if (next.bastions) {
				wallView.setBastions(next.bastions);
				structures.setLitKeeps(litKeeps(next.bastions.garrisons));
			}
			siegeView.watch(next, at);
		},
		render(now) {
			const passed = clock.tick(now);
			if (passed !== null && governor.add(passed)) resize();
			rig.update(now);
			draw(now);
		},
		resize,
		setSelection(selection) {
			marks.selection = selection;
			lines.selected = selection.stretch ?? null;
			wallView.selected = selection.walls ?? [];
			siegeView.squads = selection.squads;
			siegeView.selected = selection.gear ?? null;
		},
		setPreview(preview) {
			marks.preview = preview;
			structures.setPreview(preview);
		},
		setWays: (ways) => lines.setWays(ways),
		setLine(line) {
			lines.preview = line;
			wallView.line = line;
		},
		setWalls(next) {
			const isMoved = tilesOf(next) !== (walls && tilesOf(walls));
			walls = next;
			if (isMoved) clearLand();
			wallView.setWalls(next, performance.now());
			crown.setWalls(next, homes);
			siegeView.setWalls(next);
		},
		setSiege(next) {
			siege = next;
			siegeView.setSiege(next, performance.now());
			wallView.setPosterns(next.posterns);
		},
		setSiegePreview(preview) {
			siegeView.preview = preview;
		},
		setWallPart(part) {
			wallView.part = part;
		},
		setOutwork(outwork) {
			wallView.outwork = outwork;
		},
		setHover(target) {
			marks.hovered = target?.type === "building" ? target.id : null;
			lines.hovered = target?.type === "stretch" ? target.id : null;
			wallView.hovered = target?.type === "wall" ? target.id : null;
			siegeView.hovered = target?.type === "gear" ? target.id : null;
		},
		showOrder(x, y, kind) {
			marks.showOrder(x, y, kind, performance.now());
		},
		setCrosshair(position) {
			marks.crosshair = position;
		},
		pick: (x, y, passOwn) =>
			pickAt(
				{
					rig,
					figures,
					snapshot: snapshot ?? EMPTY,
					ground,
					shapeOf,
					crown,
					walls,
					siege,
				},
				x,
				y,
				passOwn,
			),
		pickSquads: (x0, y0, x1, y1) =>
			pickSquadsIn(
				{ rig, snapshot: snapshot ?? EMPTY, ground, crown },
				x0,
				y0,
				x1,
				y1,
			),
		groundAt: (x, y) => rig.groundAt(x, y),
		toScreen: (x, y) => rig.toScreen(x, y, ground.heightAt(x, y)),
		pan: (deltaX, deltaY) => rig.pan(deltaX, deltaY),
		rotate: (radians) => rig.rotate(radians),
		zoom: (amount, x, y) => rig.zoom(amount, x, y),
		lookAt: (x, y, instant, ride) =>
			rig.lookAt(
				x,
				y,
				instant || (ride !== undefined && lessMotion.matches),
				ride,
			),
		camera: () => rig.pose(),
		info: () => ({ path, gpu, quality: governor.quality, frameMs: clock.mean }),
		dispose() {
			scene.dispose();
			engine.dispose();
			FloatingOriginCurrentScene.getScene = noScene;
		},
	};
	await breathe();
	draw(performance.now());
	await scene.whenReadyAsync(true);
	await drawHidden(
		scene.meshes.filter((mesh) => mesh instanceof Mesh),
		async () => {
			await scene.whenReadyAsync(true);
			await lighting.shadows.forceCompilationAsync();
			// Shadows rest between two drawings, here they are part of it.
			lighting.shadows.getShadowMap()?.resetRefreshCounter();
			engine.beginFrame();
			scene.render(true, true);
			engine.endFrame();
		},
	);
	return view;
};
