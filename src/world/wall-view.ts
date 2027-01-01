/**
 * Walls in the picture: pieces along their course, building sites, damage, collapse with dust,
 * plans as a pale shape, and the signs on them. Boards: `DeskWall` to `DeskWallMend`.
 */

import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { Material } from "@babylonjs/core/Materials/material";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { RawTexture2DArray } from "@babylonjs/core/Materials/Textures/rawTexture2DArray";
import type { Scene } from "@babylonjs/core/scene";
import {
	type Bastions,
	type Houses,
	HUMAN,
	METERS_PER_TILE,
	rulesOf,
	type Tile,
	type WallPiece,
	type Walls,
} from "../sim/protocol";
import { hoardingPlan, turretPlaces } from "./bastions";
import { Batch, createMesh } from "./batch";
import { type Eye, sphereInView } from "./camera-rig";
import { hoistFlag } from "./flags";
import { type GrateLook, grateAt, justFallen, type Rests } from "./grates";
import type { Ground } from "./ground";
import { shieldOf } from "./houses";
import { createRandom } from "./noise";
import type { QualitySettings } from "./quality";
import { createGroundSigns, pixelAt, plate, type Tone } from "./sign-tools";
import type { SpriteName } from "./sprite-atlas";
import type { SpriteLayers } from "./sprites";
import { createSurfaceMaterial } from "./surface-material";
import type { LinePreview, OutworkPreview, WallPreview } from "./view";
import {
	TOWER_FLAG,
	TURRET_POLE,
	TURRET_TOP,
	WALL,
	type WallModelName,
	wallModel,
} from "./wall-models";
import {
	builtStairs,
	type NodePart,
	type Run,
	shapeWalls,
	type WallNode,
	type WallShape,
} from "./wall-shape";
import { WARM_WALLS } from "./warm-up";
import type { WayPoint } from "./ways";

type Look = "done" | "rising" | "ghost";
type TintBatch = Batch<"tint">;

/** One model at its place. */
interface Bit {
	model: WallModelName;
	look: Look;
	matrix: Float32Array;
	/** Brightness, or the height up to which it stands already. */
	tone: number;
	x: number;
	y: number;
	z: number;
}

interface Fall extends Tile {
	owner: number;
	at: number;
	bits: Bit[];
}

const WHITE: Tone = [1, 1, 1];
const WOAD: Tone = [0.24, 0.44, 0.9];
const MADDER: Tone = [0.8, 0.27, 0.22];
/** Metres around a bit that it fills. */
const REACH = 5;
const SHADOW_REACH = 12;
/** From here on nobody sees rails and beams, in metres. */
const FINE_TO = 150;
/** How long a wall needs to come down, how long its dust hangs, how long its sign stands. */
const DROP_MS = 750;
const DUST_MS = 6_500;
const FALL_SIGN_MS = 20_000;
const HIT_MS = 1_100;
/** How long a portcullis falls, and its dust hangs. */
const GRATE_MS = 320;
const GRATE_DUST_MS = 1_500;
/** A piece counts as being mended for so long after its last gain. */
const MEND_MS = 2_500;
const SIGN = 54;
const SIGN_UP = 26;
const CREST = { wide: 0.7, shape: 1.17, y: 4.21, z: 1.84, visibleTo: 170 };
/** Metres over the ground up to which a piece is built. */
const TOP: Record<NodePart, number> = {
	outwall: 2.9,
	palisade: 3.4,
	wall: 6.8,
	palisadeGate: 3.9,
	gate: 7.3,
	tower: 9.9,
};
/** What shows of a site before its turn comes. */
const FOOTING = 0.22;

export interface WallInput {
	eye: Eye;
	now: number;
	seconds: number;
	/** CSS pixels. */
	viewHeight: number;
	sprites: SpriteLayers;
	settings: QualitySettings;
	/** For players who want less motion. */
	isStill: boolean;
}

export interface WallView {
	line: LinePreview | null;
	part: WallPreview | null;
	outwork: OutworkPreview | null;
	/** Ids of pieces. */
	selected: readonly number[];
	hovered: number | null;
	/** Tells whether somebody goes through the postern of a tile. */
	opens: (tile: Tile) => boolean;
	/** Ids of gates that are posterns. */
	setPosterns(ids: ReadonlySet<number>): void;
	setWalls(walls: Walls, now: number): void;
	/** Portcullises of both sides: one that begins to rest has just fallen. */
	setDrops(next: Rests, now: number): void;
	/** Hoardings, and which blocks are outworks. */
	setBastions(bastions: Bastions): void;
	/** Tick of the last snapshot: sites grow. */
	watch(tick: number): void;
	update(input: WallInput): void;
}

const keyOf = ({ x, y }: Tile): number => y * 4096 + x;
const partOf = ({ part, isOutwall }: WallPiece): NodePart =>
	isOutwall ? "outwall" : part;
/** With a walk, so that a breach leaves a stump beside it. */
const isStone = (part: NodePart): boolean =>
	part !== "palisade" && part !== "palisadeGate" && part !== "outwall";

export function createWallView(
	scene: Scene,
	ground: Ground,
	surfaces: RawTexture2DArray,
	matt: StandardMaterial,
	shadows: ShadowGenerator,
	/** Middles of the castles by owner, in tiles. */
	homes: readonly Tile[],
	{ fineDetail }: QualitySettings,
	houses: Houses,
): WallView {
	const rising = createSurfaceMaterial(
		"wall rising",
		scene,
		surfaces,
		"rising",
	).material;
	rising.backFaceCulling = false;
	const ghost = createSurfaceMaterial(
		"wall ghost",
		scene,
		surfaces,
		"ghost",
	).material;
	ghost.alpha = 0.74;
	ghost.transparencyMode = Material.MATERIAL_ALPHABLEND;
	ghost.needDepthPrePass = true;
	const materials: Record<Look, StandardMaterial> = {
		done: matt,
		rising,
		ghost,
	};
	const { stroke, lay } = createGroundSigns(ground);

	const batches = new Map<string, TintBatch>();
	const batchOf = (
		model: WallModelName,
		look: Look,
		isFine: boolean,
	): TintBatch => {
		const name = `${model} ${look}${isFine ? " fine" : ""}`;
		const known = batches.get(name);
		if (known) return known;
		const mesh = createMesh(
			name,
			wallModel(model, isFine),
			materials[look],
			scene,
		);
		mesh.receiveShadows = look !== "ghost";
		if (look === "ghost") mesh.alphaIndex = 1;
		const batch: TintBatch = new Batch(mesh, { tint: 4 }, 16);
		// On weak graphics five hundred pieces would cost more in the shadow than in the picture.
		if (look === "done" && fineDetail) batch.castShadows(shadows);
		batches.set(name, batch);
		return batch;
	};
	for (const model of WARM_WALLS) {
		batchOf(model, "done", false);
		if (fineDetail) batchOf(model, "done", true);
	}
	batchOf("wall", "rising", fineDetail);
	batchOf("wall", "ghost", fineDetail);

	let walls: Walls | null = null;
	let posterns: ReadonlySet<number> = new Set();
	let tick = 0;
	let shapes: WallShape[] = [];
	let bits: Bit[] = [];
	let sites: { piece: WallPiece; bits: Bit[] }[] = [];
	let falls: Fall[] = [];
	const bitsOf = new Map<number, Bit[]>();
	const parts = new Map<number, { part: NodePart; owner: number }>();
	let bastions: Bastions | null = null;
	/** What the hoardings and outworks looked like when their models were placed. */
	let bastionKey = "";
	let hung: { id: number; owner: number; isTower: boolean; bits: Bit[] }[] = [];
	let turrets: { bits: Bit[]; owner: number; line: number }[] = [];
	const hits = new Map<number, number>();
	const gains = new Map<number, number>();
	/** When the portcullis of a gate fell, by id. */
	const drops = new Map<number, number>();
	let rests: Rests | null = null;
	/** Gates whose portcullis has fallen and that nobody has opened since. */
	const down = new Set<number>();
	let plans: Bit[] = [];
	let planned: Pick<WallView, "line" | "part" | "outwork"> = {
		line: null,
		part: null,
		outwork: null,
	};

	/** Leads a model along a run, sheared with the slope. Its outside is right of the way. */
	const bent = (
		model: WallModelName,
		{ from, to }: Run,
		look: Look,
		tone: number,
		/** Length of the model in metres. */
		length = METERS_PER_TILE,
	): Bit => {
		const [x0, x1] = [from.x * METERS_PER_TILE, to.x * METERS_PER_TILE];
		const [z0, z1] = [from.y * METERS_PER_TILE, to.y * METERS_PER_TILE];
		const low = ground.heightAt(from.x, from.y);
		const high = ground.heightAt(to.x, to.y);
		const [dx, dz] = [x1 - x0, z1 - z0];
		const far = Math.hypot(dx, dz) || 1;
		const [x, y, z] = [(x0 + x1) / 2, (low + high) / 2, (z0 + z1) / 2];
		const matrix = Float32Array.from([
			...[dx / length, (high - low) / length, dz / length, 0],
			...[0, 1, 0, 0],
			...[-dz / far, 0, dx / far, 0],
			...[x, y, z, 1],
		]);
		return { model, look, matrix, tone, x, y, z };
	};
	/** Puts a model upright at a point, its outside to `out`. */
	const upright = (
		model: WallModelName,
		at: WayPoint,
		out: WayPoint,
		look: Look,
		tone: number,
		y = ground.heightAt(at.x, at.y),
	): Bit => {
		const [x, z] = [at.x * METERS_PER_TILE, at.y * METERS_PER_TILE];
		const matrix = Float32Array.from([
			...[out.y, 0, -out.x, 0],
			...[0, 1, 0, 0],
			...[out.x, 0, out.y, 0],
			...[x, y, z, 1],
		]);
		return { model, look, matrix, tone, x, y, z };
	};

	const middleOf = ({ x, y }: Tile): WayPoint => ({ x: x + 0.5, y: y + 0.5 });
	/** A run through the tile whose inside lies towards `inner`. */
	const through = (tile: Tile, inner: WayPoint, aside = 0): Run => {
		const middle = middleOf(tile);
		const at = (share: number): WayPoint => ({
			x: middle.x + inner.y * share + inner.x * aside,
			y: middle.y - inner.x * share + inner.y * aside,
		});
		return { from: at(0.5), to: at(-0.5) };
	};

	/** Everything that shows a standing or planned piece. */
	const build = (
		shape: WallShape,
		piece: Pick<WallPiece, "stage" | "state"> & {
			part: NodePart;
			isPostern?: boolean;
		},
		look: Look,
		tone: number,
	): Bit[] => {
		const { node, kind, runs, joints, sides } = shape;
		const { part, stage, state } = piece;
		const list: Bit[] = [];
		const run = runs[0];
		const isDamaged = stage === "damaged";
		const isBrittle = stage === "brittle" || stage === "collapsed";
		if (kind === "tower") {
			const model = isBrittle
				? "towerBrittle"
				: isDamaged
					? "towerDamaged"
					: "tower";
			const out = { x: -shape.inner.x, y: -shape.inner.y };
			list.push(upright(model, middleOf(node), out, look, tone));
		} else if (kind === "gate" && run && piece.isPostern) {
			const worn = isBrittle ? 0.84 : isDamaged ? 0.92 : 1;
			list.push(bent("posternShut", run, look, look === "done" ? worn : tone));
		} else if (kind === "gate" && run) {
			const wood = part === "palisadeGate" ? "palisadeGate" : "gate";
			const leaves =
				state === "open" ? "Open" : state === "shut" ? "Shut" : "Half";
			const worn = isBrittle ? 0.84 : isDamaged ? 0.92 : 1;
			const done = look === "done";
			list.push(bent(`${wood}${leaves}`, run, look, done ? worn : tone));
			if (done && worn < 1) {
				list.push(bent(`${wood}Scars`, run, look, tone));
				const back = { from: run.to, to: run.from };
				if (isBrittle) list.push(bent(`${wood}Scars`, back, look, tone));
			}
		} else if (part === "palisade" || part === "outwall") {
			const post = part === "outwall" ? "outwallJoint" : "post";
			const model: WallModelName = isBrittle
				? `${part}Brittle`
				: isDamaged
					? `${part}Damaged`
					: part;
			for (const each of runs) list.push(bent(model, each, look, tone));
			for (const { x, y, out } of joints) {
				list.push(upright(post, { x, y }, out, look, tone));
			}
			if (runs.length > 2) {
				list.push(upright(post, middleOf(node), { x: 0, y: 1 }, look, tone));
			}
		} else if (kind === "run" && run) {
			const hasSlit = (node.x * 2 + node.y) % 3 === 0;
			const model = isBrittle
				? "wallBrittle"
				: isDamaged
					? "wallDamaged"
					: hasSlit
						? "wallSlit"
						: "wall";
			list.push(bent(model, run, look, tone));
			for (const { x, y, out } of joints) {
				list.push(upright("joint", { x, y }, out, look, tone));
			}
		} else {
			const middle = middleOf(node);
			const pillar = isBrittle ? "pillarBroken" : "pillar";
			list.push(upright(pillar, middle, { x: 0, y: 1 }, look, tone));
			const from = WALL.armFrom / METERS_PER_TILE;
			for (const [i, each] of runs.entries()) {
				const free = shape.bare[i];
				const cut = (point: WayPoint): WayPoint =>
					point.x === middle.x && point.y === middle.y
						? {
								x:
									middle.x +
									(each.from.x + each.to.x - 2 * middle.x) * 2 * from,
								y:
									middle.y +
									(each.from.y + each.to.y - 2 * middle.y) * 2 * from,
							}
						: point;
				list.push(
					bent(
						free?.outer
							? free.inner
								? "armBare"
								: "armRailed"
							: free?.inner
								? "armOpen"
								: "arm",
						{ from: cut(each.from), to: cut(each.to) },
						look,
						tone,
						METERS_PER_TILE / 2 - WALL.armFrom,
					),
				);
			}
			if (shape.floor) {
				list.push(upright("floor", shape.floor, { x: 0, y: 1 }, look, tone));
			}
			for (const { way, isOuter } of sides) {
				if (isOuter ? isBrittle : !fineDetail) continue;
				if (!isOuter && node.stairs.length > 0) continue;
				const model = isOuter
					? isDamaged
						? "breastDamaged"
						: "breast"
					: "rail";
				list.push(upright(model, middle, way, look, tone));
			}
		}
		if (isStone(part) && !isBrittle) {
			for (const side of node.stairs) {
				const inner = {
					x: side === "east" ? 1 : side === "west" ? -1 : 0,
					y: side === "south" ? 1 : side === "north" ? -1 : 0,
				};
				const isStraight =
					kind === "run" &&
					run &&
					(run.from.x === run.to.x || run.from.y === run.to.y);
				const aside = kind === "tower" ? 0.24 : kind === "corner" ? 0.03 : 0;
				if (kind === "gate") continue;
				// Men get up inside a block, not through its battlements.
				if (shape.isBlock && kind === "corner") continue;
				list.push(
					bent(
						"stairs",
						kind === "run" && run && !isStraight
							? run
							: through(node, inner, aside),
						look,
						tone,
					),
				);
			}
		}
		return list;
	};

	const nodeOf = (piece: WallPiece): WallNode => {
		const { x, y, owner, stairs } = piece;
		return { x, y, part: partOf(piece), owner, stairs };
	};

	const ruin = (
		{ node, runs, kind }: WallShape,
		standing: ReadonlyMap<number, WallPiece>,
	): Bit[] => {
		const isWood = node.part.startsWith("palisade");
		const run = runs[0];
		const middle =
			kind === "run" && run
				? { x: (run.from.x + run.to.x) / 2, y: (run.from.y + run.to.y) / 2 }
				: middleOf(node);
		const out = (node.x + node.y) % 2 ? { x: 0, y: 1 } : { x: 1, y: 0 };
		const list = [
			upright(isWood ? "palisadeHeap" : "heap", middle, out, "done", 1),
		];
		if (!isStone(node.part)) return list;
		const centre = middleOf(node);
		for (const { from, to } of runs) {
			for (const [end, other] of [
				[from, to],
				[to, from],
			] as const) {
				if (end.x === centre.x && end.y === centre.y) continue;
				const beside = standing.get(
					keyOf({
						x: Math.floor(2 * end.x - centre.x),
						y: Math.floor(2 * end.y - centre.y),
					}),
				);
				if (
					!beside?.isUp ||
					!isStone(partOf(beside)) ||
					beside.part === "tower"
				) {
					continue;
				}
				const [dx, dy] = [end.x - other.x, end.y - other.y];
				const far = Math.hypot(dx, dy);
				// The model leads to the edge along x.
				const side = { x: -dy / far, y: dx / far };
				list.push(upright("stub", end, side, "done", 1));
			}
		}
		return list;
	};

	const settle = (): void => {
		if (!walls) return;
		const { pieces, rubble } = walls;
		const standing = new Map(pieces.map((piece) => [keyOf(piece), piece]));
		const nodes = pieces.map((piece) => ({
			...nodeOf(piece),
			stairs: builtStairs(piece, rubble),
		}));
		for (const tile of rubble) {
			const known = parts.get(keyOf(tile));
			const beside = [
				[1, 0],
				[-1, 0],
				[0, 1],
				[0, -1],
			]
				.map(([x, y]) =>
					standing.get(
						keyOf({ x: tile.x + (x as number), y: tile.y + (y as number) }),
					),
				)
				.find((piece) => piece !== undefined);
			const part =
				known?.part ?? (beside && !isStone(beside.part) ? "palisade" : "wall");
			nodes.push({
				...tile,
				part: part === "tower" || part === "gate" ? "wall" : part,
				owner: known?.owner ?? beside?.owner ?? HUMAN,
				stairs: [],
			});
		}
		shapes = shapeWalls(nodes, homes);
		bits = [];
		sites = [];
		bitsOf.clear();
		for (const [i, shape] of shapes.entries()) {
			const piece = pieces[i];
			if (!piece) {
				bits.push(...ruin(shape, standing));
				continue;
			}
			if (!piece.isUp) {
				const look = { ...piece, part: partOf(piece) };
				sites.push({ piece, bits: build(shape, look, "rising", 0) });
				continue;
			}
			const isPostern = posterns.has(piece.id);
			const own = build(
				shape,
				{ ...piece, part: partOf(piece), isPostern },
				"done",
				1,
			);
			bitsOf.set(keyOf(piece), own);
			bits.push(...own);
			if (piece.becomes === "tower") {
				const grown = { ...shape, kind: "tower" as const };
				sites.push({
					piece,
					bits: build(
						grown,
						{ ...piece, part: "tower", stage: "intact" },
						"rising",
						0,
					),
				});
			} else if (piece.becomes) sites.push({ piece, bits: [] });
		}
		hang();
		plan(true);
	};

	/** A turret at each corner of an outwork whose piece is not about to fall. */
	const turretBits = (tiles: readonly Tile[], look: Look): Bit[] => {
		const out = { x: 0, y: 1 };
		return turretPlaces(tiles).map((at) => upright("turret", at, out, look, 1));
	};

	/** Places the models of hoardings and turrets. */
	const hang = (): void => {
		hung = [];
		turrets = [];
		if (!walls || !bastions) return;
		const { pieces } = walls;
		const { hoardings, outworks } = bastions;
		for (const [i, piece] of pieces.entries()) {
			const own = hoardings.get(piece.id);
			const shape = shapes[i];
			if (!own || !shape) continue;
			const look = own.readyTicks > 0 ? "rising" : "done";
			const isTower = piece.part === "tower";
			const made = hoardingPlan(shape).map((one) =>
				"run" in one
					? bent(one.model, one.run, look, 1, one.length)
					: upright(one.model, one.at, one.out, look, 1),
			);
			hung.push({ id: piece.id, owner: piece.owner, isTower, bits: made });
		}
		for (const { line, owner, buildTicks } of outworks) {
			const block = pieces.filter((piece) => piece.line === line);
			if (block.length === 0) continue;
			const look = buildTicks === null ? "done" : "rising";
			const all = turretBits(block, look);
			const firm = all.filter((_, i) => block[i]?.stage !== "brittle");
			const [lead] = turretPlaces(block);
			const isLeadUp = firm[0] !== undefined && firm[0] === all[0];
			if (lead && isLeadUp && look === "done") {
				firm.unshift(upright("mast", lead, { x: 0, y: 1 }, look, 1));
			}
			turrets.push({ bits: firm, owner, line });
		}
	};

	/** Works out the pale shape of what is planned. */
	const plan = (isForced = false): void => {
		const { line, part, outwork } = view;
		if (
			!isForced &&
			planned.line === line &&
			planned.part === part &&
			planned.outwork === outwork
		) {
			return;
		}
		planned = { line, part, outwork };
		plans = [];
		if (outwork) {
			const { x, y } = outwork;
			const nodes = [0, 1, 2, 3].map(
				(i): WallNode => ({
					x: x + (i % 2),
					y: y + (i >> 1),
					part: "wall",
					owner: HUMAN,
					stairs: [],
				}),
			);
			const look = {
				part: "wall",
				stage: "intact",
				state: "automatic",
			} as const;
			for (const shape of shapeWalls(nodes, homes)) {
				plans.push(...build(shape, look, "ghost", 1));
			}
			plans.push(...turretBits(nodes, "ghost"));
		}
		if (
			line &&
			(line.kind === "wall" ||
				line.kind === "palisade" ||
				line.kind === "outwall")
		) {
			const own = (walls?.pieces ?? []).filter(({ owner }) => owner === HUMAN);
			const taken = new Set(own.map(keyOf));
			const fresh = line.tiles.filter(
				(tile) => tile.spot === "new" && !taken.has(keyOf(tile)),
			);
			const kind = line.kind;
			const nodes = [
				...fresh.map(
					({ x, y }): WallNode => ({
						x,
						y,
						part: kind,
						owner: HUMAN,
						stairs: [],
					}),
				),
				...own.map(nodeOf),
			];
			const look = { part: kind, stage: "intact", state: "automatic" } as const;
			for (const shape of shapeWalls(nodes, homes).slice(0, fresh.length)) {
				plans.push(...build(shape, look, "ghost", 1));
			}
		}
		if (part) {
			const shape = shapes.find(
				({ node }) => node.x === part.x && node.y === part.y,
			);
			if (!shape) return;
			const kind = part.part === "tower" ? "tower" : "gate";
			const inner = shape.inner;
			const runs = [through(part, inner)];
			plans.push(
				...build(
					{ ...shape, node: { ...shape.node, stairs: [] }, kind, runs },
					{
						part: part.part,
						stage: "intact",
						state: "automatic",
						isPostern: part.isPostern ?? false,
					},
					"ghost",
					1,
				),
			);
		}
	};

	const show = (
		{ model, look, matrix, tone, x, y, z }: Bit,
		{ eye, settings }: WallInput,
		tint: Tone,
		sunk = 0,
		height = tone,
	): void => {
		const reach = REACH + (settings.fineDetail ? SHADOW_REACH : 0);
		if (!sphereInView(eye, x, y + 3, z, reach)) return;
		const far = Math.hypot(
			x - (eye.position[0] as number),
			y - (eye.position[1] as number),
			z - (eye.position[2] as number),
		);
		const { list } = batchOf(model, look, settings.fineDetail && far < FINE_TO);
		const slot = list.add();
		const data = list.data;
		data.matrix.set(matrix, slot * 16);
		if (sunk) data.matrix[slot * 16 + 13] = y - sunk;
		data.tint[slot * 4] = tint[0];
		data.tint[slot * 4 + 1] = tint[1];
		data.tint[slot * 4 + 2] = tint[2];
		data.tint[slot * 4 + 3] = height;
	};

	/** Dust that rises from the foot of a falling wall and drifts away. */
	const dust = (
		{ eye, sprites }: WallInput,
		{ x, y }: Tile,
		age: number,
		count: number,
		strength: number,
		size: number,
	): void => {
		const random = createRandom(keyOf({ x, y }));
		const base = ground.heightAt(x + 0.5, y + 0.5);
		for (let i = 0; i < count; i++) {
			const [angle, far, own] = [random() * 6.3, random(), random()];
			const spread = (0.8 + 2.4 * Math.sqrt(age)) * size * (0.3 + far);
			const wide = size * (1.5 + 3.2 * Math.sqrt(age)) * (0.7 + own * 0.6);
			const tone = 0.74 + own * 0.1;
			sprites.air.add(
				"smoke",
				(x + 0.5) * METERS_PER_TILE + Math.cos(angle) * spread,
				base + 0.5 + size * (own * 2.2 + age * 2.4 * (0.4 + own)),
				(y + 0.5) * METERS_PER_TILE + Math.sin(angle) * spread,
				eye.right,
				wide,
				eye.up,
				wide,
				tone,
				tone * 0.95,
				tone * 0.86,
				strength * Math.min(1, age * 14 + 0.25) * (1 - age) ** 1.5,
			);
		}
	};

	const signAt = (
		input: WallInput,
		sprite: SpriteName,
		at: WayPoint,
		up: number,
	): void => {
		const x = at.x * METERS_PER_TILE;
		const y = ground.heightAt(at.x, at.y) + up;
		const z = at.y * METERS_PER_TILE;
		const pixel = pixelAt(input, x, y, z);
		plate(input, sprite, x, y, z, pixel, 0, SIGN_UP, SIGN, SIGN, WHITE);
	};

	/** Line on the ground around pieces that belong together. */
	const outline = (
		{ eye, sprites }: WallInput,
		chosen: readonly WallShape[],
		sprite: SpriteName,
	): void => {
		const width = Math.max(0.12, eye.distance * 0.0026);
		const tiles = new Set(chosen.map(({ node }) => keyOf(node)));
		const layer = sprites.ground;
		for (const { node, kind, runs } of chosen) {
			const middle = middleOf(node);
			if (kind === "tower") {
				if (sprite === "line") {
					lay(layer, "ring", middle.x, middle.y, 1.75, 1.75, 0, WHITE, 1);
				} else {
					const at = (i: number): WayPoint => ({
						x: middle.x + Math.cos((i * Math.PI) / 6) * 0.78,
						y: middle.y + Math.sin((i * Math.PI) / 6) * 0.78,
					});
					for (let i = 0; i < 12; i++) {
						stroke(layer, sprite, at(i), at(i + 1), width, WHITE, 1);
					}
				}
				continue;
			}
			const out = kind === "gate" ? 0.6 : isStone(node.part) ? 0.47 : 0.2;
			for (const { from, to } of runs) {
				const [dx, dy] = [to.x - from.x, to.y - from.y];
				const far = Math.hypot(dx, dy) || 1;
				const beside = (point: WayPoint, side: number): WayPoint => ({
					x: point.x - (dy / far) * out * side,
					y: point.y + (dx / far) * out * side,
				});
				for (const side of [-1, 1]) {
					stroke(
						layer,
						sprite,
						beside(from, side),
						beside(to, side),
						width,
						WHITE,
						1,
					);
				}
				for (const end of [from, to]) {
					const next = {
						x: Math.floor(2 * end.x - middle.x),
						y: Math.floor(2 * end.y - middle.y),
					};
					if (end.x === middle.x && end.y === middle.y) continue;
					if (tiles.has(keyOf(next))) continue;
					stroke(
						layer,
						sprite,
						beside(end, -1),
						beside(end, 1),
						width,
						WHITE,
						1,
					);
				}
			}
		}
	};

	const crest = ({ eye, sprites }: WallInput, shape: WallShape): void => {
		const run = shape.runs[0];
		if (!run) return;
		const { from, to } = run;
		const [dx, dz] = [to.x - from.x, to.y - from.y];
		const x = ((from.x + to.x) / 2) * METERS_PER_TILE - dz * CREST.z;
		const z = ((from.y + to.y) / 2) * METERS_PER_TILE + dx * CREST.z;
		const y =
			(ground.heightAt(from.x, from.y) + ground.heightAt(to.x, to.y)) / 2 +
			CREST.y;
		const far = Math.hypot(
			x - (eye.position[0] as number),
			z - (eye.position[2] as number),
		);
		if (far > CREST.visibleTo || !sphereInView(eye, x, y, z, 1)) return;
		sprites.ground.add(
			shape.node.owner === HUMAN ? "crest0" : "crest1",
			x,
			y,
			z,
			[dx, 0, dz],
			CREST.wide,
			[0, 1, 0],
			CREST.wide * CREST.shape,
			0.92,
			0.92,
			0.92,
			1,
		);
	};

	const flag = ({ eye, sprites }: WallInput, { node }: WallShape): void => {
		const at = middleOf(node);
		const y = ground.heightAt(at.x, at.y) + TOWER_FLAG;
		const [x, z] = [at.x * METERS_PER_TILE, at.y * METERS_PER_TILE];
		if (sphereInView(eye, x, y, z, 4)) {
			hoistFlag(sprites, node.owner, x, y, z, eye.distance);
		}
	};

	/** Gates whose portcullis falls or has to be drawn on its own, see `grates.ts`. */
	const grates = (now: number, isStill: boolean): Map<Bit, GrateLook> => {
		const looks = new Map<Bit, GrateLook>();
		if (down.size === 0) return looks;
		for (const piece of walls?.pieces ?? []) {
			if (!down.has(piece.id)) continue;
			const at = drops.get(piece.id);
			const age = at === undefined || isStill ? 1 : (now - at) / GRATE_MS;
			const share = age < 1 ? Math.max(0, age) : null;
			const look = grateAt(piece, share, true);
			if (share === null && piece.state !== "shut") down.delete(piece.id);
			const gate =
				look &&
				bitsOf
					.get(keyOf(piece))
					?.find(({ model }) =>
						/^(g|palisadeG)ate(Half|Open|Shut)$/.test(model),
					);
			if (gate) looks.set(gate, look);
		}
		return looks;
	};

	/** Flames and smoke on a hoarding; its wall stands on unharmed. */
	const blaze = (
		{ eye, seconds, sprites }: WallInput,
		{ x, z }: Bit,
		y: number,
		seed: number,
	): void => {
		for (let i = 0; i < 4; i++) {
			const own = (seed * 0.37 + i * 0.618) % 1;
			const beat = seconds * (1.7 + own) + i * 1.9;
			const high = 2.2 * (0.75 + 0.25 * Math.sin(beat * 4.3));
			const [px, pz] = [x + (own - 0.5) * 2.6, z + ((own * 7.1) % 1) - 0.5];
			sprites.air.add(
				Math.floor(beat * 2) % 2 === 0 ? "flame" : "flame2",
				px,
				y + high * 0.4,
				pz,
				eye.right,
				1.3,
				[0, 1, 0],
				high,
				1,
				1,
				1,
				0.9,
			);
			const age = (seconds * 0.22 + own) % 1;
			sprites.air.add(
				"smoke",
				px + age * age * 3,
				y + 1.5 + age * 6,
				pz,
				eye.right,
				1.2 + 2.6 * age,
				eye.up,
				1.2 + 2.6 * age,
				0.3,
				0.29,
				0.28,
				0.5 * (1 - age),
			);
		}
	};

	const drawBastions = (input: WallInput, cloth: Tone): void => {
		if (!bastions) return;
		const { hoarding, hoardings, outwork, outworks } = bastions;
		for (const { id, isTower, bits: own } of hung) {
			const state = hoardings.get(id);
			if (!state) continue;
			const walk = isTower ? 8 : WALL.walk;
			const share = Math.min(1, 1 - state.readyTicks / hoarding.buildTicks);
			if (share <= 0) continue;
			// It grows from its struts up to the ridge of its roof.
			const height = walk - 1.7 + 4.6 * share;
			const isUp = state.readyTicks === 0;
			for (const bit of own) show(bit, input, cloth, 0, isUp ? 1 : height);
			const [first] = own;
			if (state.burnTicks > 0 && first) {
				if (sphereInView(input.eye, first.x, first.y + walk, first.z, 7)) {
					blaze(input, first, first.y + walk + 0.6, id);
				}
			}
		}
		for (const { bits: own, owner, line } of turrets) {
			const state = outworks.find((one) => one.line === line);
			if (!state) continue;
			const { buildTicks } = state;
			const share = 1 - (buildTicks ?? 0) / outwork.buildTicks;
			const height =
				buildTicks === null ? 1 : FOOTING + (TOP.wall + 1.2) * share;
			for (const bit of own) show(bit, input, cloth, 0, height);
			const [mast] = own;
			if (mast?.model !== "mast") continue;
			const { eye, sprites } = input;
			const y = mast.y + TURRET_TOP + TURRET_POLE - 0.15;
			if (!sphereInView(eye, mast.x, y, mast.z, 5)) continue;
			hoistFlag(sprites, owner, mast.x, y, mast.z, eye.distance);
		}
	};

	const view: WallView = {
		line: null,
		part: null,
		outwork: null,
		selected: [],
		hovered: null,
		opens: () => false,
		setPosterns(ids) {
			const isSame =
				ids.size === posterns.size && [...ids].every((id) => posterns.has(id));
			posterns = ids;
			if (!isSame) settle();
		},
		setWalls(next, now) {
			if (walls) {
				const before = new Map(walls.pieces.map((piece) => [piece.id, piece]));
				for (const { id, hp, isUp } of next.pieces) {
					const old = before.get(id);
					if (!old?.isUp || !isUp) continue;
					if (hp < old.hp) hits.set(id, now);
					if (hp > old.hp) gains.set(id, now);
				}
				const old = new Set(walls.rubble.map(keyOf));
				for (const tile of next.rubble) {
					const key = keyOf(tile);
					if (old.has(key)) continue;
					falls.push({
						...tile,
						owner: parts.get(key)?.owner ?? HUMAN,
						at: now,
						bits: bitsOf.get(key) ?? [],
					});
				}
			}
			walls = next;
			for (const piece of next.pieces) {
				parts.set(keyOf(piece), { part: partOf(piece), owner: piece.owner });
			}
			settle();
		},
		setDrops(next, now) {
			for (const id of justFallen(rests, next)) drops.set(id, now);
			for (const [id, rest] of next) if (rest > 0) down.add(id);
			rests = next;
		},
		setBastions(next) {
			bastions = next;
			const key = [
				...[...next.hoardings].map(([id, { readyTicks }]) =>
					readyTicks > 0 ? -id : id,
				),
				"|",
				...next.outworks.map(({ line, buildTicks }) =>
					buildTicks === null ? line : -line,
				),
			].join();
			if (key === bastionKey) return;
			bastionKey = key;
			hang();
		},
		watch(next) {
			tick = next;
		},
		update(input) {
			const { now, seconds, isStill } = input;
			plan();
			for (const batch of batches.values()) batch.list.begin();
			const cloth = shieldOf(HUMAN, houses);
			const fallen = grates(now, isStill);
			for (const bit of bits) {
				const look = fallen.get(bit);
				if (look) {
					show({ ...bit, model: look.gate }, input, cloth);
					show({ ...bit, model: look.grate }, input, cloth, look.sunk);
					continue;
				}
				const isOpen =
					bit.model === "posternShut" &&
					view.opens({
						x: Math.floor(bit.x / METERS_PER_TILE),
						y: Math.floor(bit.z / METERS_PER_TILE),
					});
				show(isOpen ? { ...bit, model: "posternOpen" } : bit, input, cloth);
			}
			if (walls) {
				for (const { piece, bits: own } of sites) {
					const part = piece.becomes ?? partOf(piece);
					const block = bastions?.outworks.find(
						({ line }) => line === piece.line,
					);
					const { buildTicks } = piece.becomes
						? walls.parts[piece.becomes]
						: rulesOf(walls, piece);
					const share =
						block && bastions
							? 1 - (block.buildTicks ?? 0) / bastions.outwork.buildTicks
							: 1 - (piece.readyTick - tick) / buildTicks;
					const height =
						share <= 0 ? FOOTING : FOOTING + TOP[part] * Math.min(1, share);
					for (const bit of own) show(bit, input, cloth, 0, height);
					if (share <= 0 || share >= 1 || !isStone(part)) continue;
					const shape = shapes.find(
						({ node }) => node.x === piece.x && node.y === piece.y,
					);
					const run =
						shape?.runs[0] ?? through(piece, shape?.inner ?? { x: 0, y: 1 });
					const isWhole = shape?.kind === "run" || shape?.kind === "gate";
					show(
						bent(
							"scaffold",
							isWhole ? run : through(piece, shape?.inner ?? { x: 0, y: 1 }),
							"done",
							1,
						),
						input,
						cloth,
					);
					dust(
						input,
						piece,
						(seconds * 0.35 + piece.id * 0.3) % 1,
						2,
						0.14,
						0.5,
					);
				}
				for (const [i, shape] of shapes.entries()) {
					const piece = walls.pieces[i];
					if (!piece || posterns.has(piece.id)) continue;
					if (shape.node.part === "gate" && shape.kind === "gate") {
						crest(input, shape);
					}
					const isWhole = piece.isUp && piece.stage !== "brittle";
					if (shape.kind === "tower" && isWhole) flag(input, shape);
				}
			}
			drawBastions(input, cloth);
			falls = falls.filter(({ at }) => now - at < FALL_SIGN_MS);
			for (const fall of falls) {
				const age = now - fall.at;
				if (age < DROP_MS && !isStill) {
					const share = age / DROP_MS;
					for (const bit of fall.bits)
						show(bit, input, cloth, 6 * share * share);
				}
				if (age < DUST_MS) dust(input, fall, age / DUST_MS, 16, 0.62, 1);
				if (fall.owner === HUMAN)
					signAt(input, "signFall", middleOf(fall), 5.5);
			}
			const chosen: WallShape[] = [];
			for (const [i, piece] of (walls?.pieces ?? []).entries()) {
				const shape = shapes[i] as WallShape;
				if (view.selected.includes(piece.id)) chosen.push(shape);
				const hit = hits.get(piece.id);
				if (hit !== undefined) {
					const age = (now - hit) / HIT_MS;
					if (age >= 1) hits.delete(piece.id);
					else dust(input, piece, age, 4, 0.34, 0.5);
				}
				const drop = drops.get(piece.id);
				if (drop !== undefined) {
					const age = (now - drop - GRATE_MS) / GRATE_DUST_MS;
					if (age >= 1) drops.delete(piece.id);
					else if (age >= 0) dust(input, piece, age, 6, 0.4, 0.55);
				}
				const gain = gains.get(piece.id);
				if (gain !== undefined) {
					if (now - gain >= MEND_MS) gains.delete(piece.id);
					else if (piece.owner === HUMAN) {
						signAt(input, "signMend", middleOf(piece), TOP[partOf(piece)]);
					}
				}
				if (piece.id === view.hovered && !view.selected.includes(piece.id)) {
					outline(input, [shape], "dash");
				}
			}
			if (chosen.length > 0) outline(input, chosen, "line");

			const isFree =
				view.line?.isAllowed ||
				view.line?.tiles.some(({ spot }) => spot === "new");
			const single = view.part ?? view.outwork;
			const pale = single ? single.isAllowed : isFree;
			const breath = isStill ? 1 : 0.94 + 0.06 * Math.sin(seconds * 2.4);
			const tint = (pale ? WOAD : MADDER).map(
				(c) => c * breath,
			) as unknown as Tone;
			for (const bit of plans) show(bit, input, tint);
			if (view.part) {
				const sign = view.part.isAllowed ? "signFree" : "signBlocked";
				signAt(input, sign, middleOf(view.part), TOP[view.part.part]);
			}
			if (view.outwork) {
				const { x, y, isAllowed } = view.outwork;
				const sign = isAllowed ? "signFree" : "signBlocked";
				signAt(input, sign, { x: x + 1, y: y + 1 }, TOP.wall + 1.5);
			}
			for (const batch of batches.values()) batch.upload();
		},
	};
	return view;
}
