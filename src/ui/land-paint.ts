/** Draws the map of a land in ink and colour, in the manner of the approved panel DeskMap. */
import { type GameMap, TERRAINS } from "../sim/protocol";
import { terrainId } from "../world/ground";
import { fractalNoise } from "../world/noise";
import { finish, type Steps } from "../world/steps";
import {
	type Glyph,
	type LandPlan,
	PICTURE_SIDE,
	type Point,
	planPicture,
} from "./land-picture";

type Rgb = readonly [number, number, number];
/** Mixes design tokens: `share` of the second one. */
type Ink = (token: string, second?: string, share?: number) => string;

const css = ([r, g, b]: Rgb): string =>
	`rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`;

function readTokens(): (token: string) => Rgb {
	const style = getComputedStyle(document.documentElement);
	const known = new Map<string, Rgb>();
	return (token) => {
		const found = known.get(token);
		if (found) return found;
		const hex = style.getPropertyValue(`--${token}`).trim().slice(1);
		const color = [0, 2, 4].map((at) =>
			Number.parseInt(hex.slice(at, at + 2), 16),
		) as unknown as Rgb;
		known.set(token, color);
		return color;
	};
}

const mixed = (a: Rgb, b: Rgb, share: number): Rgb => [
	a[0] + (b[0] - a[0]) * share,
	a[1] + (b[1] - a[1]) * share,
	a[2] + (b[2] - a[2]) * share,
];

const WATER = TERRAINS.indexOf("water");

/** Seats beyond the two houses of a match fly no colours yet. */
const HOUSES = ["house-binsenfurt", "house-sturmhut"] as const;

/**
 * The picture of a land, `PICTURE_SIDE` pixels per side. It never changes during a match.
 * `castles` are north-west tiles; the choice of a land passes all `starts`.
 */
export const paintLand = (
	map: GameMap,
	castles: readonly Point[] = map.castles,
	plan: LandPlan = planPicture(map, castles),
): HTMLCanvasElement => finish(paintSteps(map, castles, plan));

/** Rows of soil and upright things between two pauses. */
const ROWS_AT_ONCE = 48;
const THINGS_AT_ONCE = 150;

/** The same with pauses, for the time while a match is set up. */
export function* paintSteps(
	map: GameMap,
	castles: readonly Point[],
	plan: LandPlan,
): Steps<HTMLCanvasElement> {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = PICTURE_SIDE;
	const context = canvas.getContext("2d");
	if (!context) return canvas;
	const token = readTokens();
	const ink: Ink = (first, second = first, share = 0) =>
		css(mixed(token(first), token(second), share));
	context.lineJoin = context.lineCap = "round";
	const soil = yield* soilSteps(map, token);
	context.drawImage(soil, 0, 0, PICTURE_SIDE, PICTURE_SIDE);
	for (const field of plan.fields) drawField(context, ink, field);
	drawWays(context, ink, plan.ways);
	drawWater(context, ink, plan);
	for (const ford of plan.fords) drawFord(context, ink, ford);
	for (const bridge of plan.bridges) drawBridge(context, ink, bridge);
	yield;

	// What stands upright, from the back to the front.
	const upright: { y: number; draw(): void }[] = [
		...plan.hills.map((hill) => ({
			y: hill.y,
			draw: () => drawHill(context, ink, hill),
		})),
		...plan.rocks.map((rock) => ({
			y: rock.y,
			draw: () => drawRocks(context, ink, rock),
		})),
		...[...plan.trees, ...plan.groves].map((tree) => ({
			y: tree.y,
			draw: () =>
				(tree.isConifer ? drawConifer : drawLeafTree)(context, ink, tree),
		})),
		...plan.markets.map((market) => ({
			y: market.y,
			draw: () => drawMarket(context, ink, market),
		})),
		...castles.map(({ x, y }, seat) => {
			const scale = PICTURE_SIDE / map.width;
			const spot = { x: (x + 4) * scale, y: (y + 4) * scale };
			const house = HOUSES[seat];
			return {
				y: spot.y,
				draw: () =>
					drawCastle(context, ink, spot, ink(house ?? "limestone-400")),
			};
		}),
	];
	upright.sort((a, b) => a.y - b.y);
	for (const [i, { draw }] of upright.entries()) {
		draw();
		if (i % THINGS_AT_ONCE === THINGS_AT_ONCE - 1) yield;
	}
	return canvas;
}

/** Parchment, washed with green on meadows and woods and shaded on slopes. */
function* soilSteps(
	map: GameMap,
	token: (name: string) => Rgb,
): Steps<HTMLCanvasElement> {
	const side = map.width * 2;
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = side;
	const context = canvas.getContext("2d");
	if (!context) return canvas;
	const paper = mixed(token("parchment-300"), token("ochre-500"), 0.1);
	const [green, shade] = [token("green-600"), token("oak-600")];
	const light = token("parchment-100");
	const image = context.createImageData(side, side);
	const stride = map.width + 1;
	const heightAt = (x: number, y: number): number =>
		map.heights[
			Math.min(map.height, Math.max(0, y)) * stride +
				Math.min(map.width, Math.max(0, x))
		] as number;
	for (let row = 0; row < side; row++) {
		for (let column = 0; column < side; column++) {
			const [x, y] = [column / 2, row / 2];
			const at = [Math.floor(x), Math.floor(y)] as const;
			const wash = fractalNoise(x * 0.06 + 3, y * 0.06 + 8, 3);
			let color = mixed(paper, green, 0.13 + 0.3 * wash * wash);
			// Light falls from the north-west, as on the glyphs.
			const slope =
				heightAt(at[0] + 2, at[1] + 2) - heightAt(at[0] - 1, at[1] - 1);
			const lift = Math.max(-1, Math.min(1, slope / 2.4));
			if (terrainId(map, x, y) !== WATER) {
				color =
					lift > 0
						? mixed(color, light, 0.4 * lift)
						: mixed(color, shade, -0.2 * lift);
			}
			image.data.set([...color, 255], (row * side + column) * 4);
		}
		if (row % ROWS_AT_ONCE === ROWS_AT_ONCE - 1) yield;
	}
	context.putImageData(image, 0, 0);
	return canvas;
}

function trace(
	context: CanvasRenderingContext2D,
	points: readonly Point[],
	isClosed = false,
): void {
	for (const [i, { x, y }] of points.entries()) {
		if (i === 0) context.moveTo(x, y);
		else context.lineTo(x, y);
	}
	if (isClosed) context.closePath();
}

function drawField(
	context: CanvasRenderingContext2D,
	ink: Ink,
	field: LandPlan["fields"][number],
): void {
	const { x, y, sin, cos, scale } = field;
	context.save();
	context.translate(x, y);
	context.transform(cos, sin, -sin, cos, 0, 0);
	context.lineWidth = 1.1;
	context.strokeStyle = ink("oak-600");
	for (const { from, to, start, end, crop } of field.strips) {
		context.fillStyle = {
			wheat: ink("ochre-500", "parchment-300", 0.45),
			green: ink("green-600", "parchment-300", 0.5),
			furrow: ink("oak-600", "parchment-300", 0.5),
		}[crop];
		context.beginPath();
		context.rect(
			start * scale,
			from * scale,
			(end - start) * scale,
			(to - from) * scale,
		);
		context.fill();
		context.stroke();
	}
	context.restore();
}

function drawWays(
	context: CanvasRenderingContext2D,
	ink: Ink,
	ways: readonly Point[][],
): void {
	context.beginPath();
	for (const way of ways) trace(context, way);
	context.strokeStyle = ink("oak-600");
	context.lineWidth = 6.4;
	context.stroke();
	context.strokeStyle = ink("parchment-300", "ochre-500", 0.1);
	context.lineWidth = 3.6;
	context.stroke();
}

function drawWater(
	context: CanvasRenderingContext2D,
	ink: Ink,
	{ shores, waves }: LandPlan,
): void {
	const outline = new Path2D();
	for (const shore of shores) {
		for (const [i, { x, y }] of shore.entries()) {
			if (i === 0) outline.moveTo(x, y);
			else outline.lineTo(x, y);
		}
		outline.closePath();
	}
	// Sandy bank, ink line, then the water with a darker edge.
	context.strokeStyle = ink("parchment-300", "ochre-500", 0.3);
	context.lineWidth = 11;
	context.stroke(outline);
	context.strokeStyle = ink("ink");
	context.lineWidth = 3.6;
	context.stroke(outline);
	context.fillStyle = ink("woad-600", "woad-100", 0.62);
	context.fill(outline, "evenodd");
	context.save();
	context.clip(outline, "evenodd");
	context.strokeStyle = ink("woad-600", "woad-100", 0.42);
	context.lineWidth = 9;
	context.stroke(outline);
	context.restore();
	context.strokeStyle = ink("woad-600");
	context.lineWidth = 1.4;
	context.beginPath();
	for (const wave of waves) trace(context, wave);
	context.stroke();
}

function drawFord(
	context: CanvasRenderingContext2D,
	ink: Ink,
	stones: readonly Point[],
): void {
	context.strokeStyle = ink("ink");
	context.fillStyle = ink("limestone-400", "parchment-300", 0.6);
	context.lineWidth = 1.3;
	for (const { x, y } of stones) {
		context.beginPath();
		context.ellipse(x, y, 4.6, 3.2, 0, 0, Math.PI * 2);
		context.fill();
		context.stroke();
	}
}

function drawBridge(
	context: CanvasRenderingContext2D,
	ink: Ink,
	{ x, y, angle, half }: LandPlan["bridges"][number],
): void {
	context.save();
	context.translate(x, y);
	context.rotate(angle);
	context.strokeStyle = ink("ink");
	context.lineWidth = 1.7;
	context.fillStyle = ink("limestone-400");
	context.beginPath();
	context.moveTo(-half, 6);
	context.quadraticCurveTo(0, 1, half, 6);
	context.lineTo(half, 11);
	context.lineTo(half * 0.62, 11);
	context.quadraticCurveTo(0, 0, -half * 0.62, 11);
	context.lineTo(-half, 11);
	context.closePath();
	context.fill();
	context.stroke();
	context.fillStyle = ink("limestone-400", "parchment-300", 0.65);
	context.beginPath();
	context.moveTo(-half, -8);
	context.quadraticCurveTo(0, -13, half, -8);
	context.lineTo(half, 7);
	context.quadraticCurveTo(0, 2, -half, 7);
	context.closePath();
	context.fill();
	context.stroke();
	context.restore();
}

function at(
	context: CanvasRenderingContext2D,
	{ x, y, scale }: Glyph,
	draw: () => void,
): void {
	context.save();
	context.translate(x, y);
	context.scale(scale, scale);
	draw();
	context.restore();
}

/** Outlines of the glyphs, as in `docs/design/screens/panels/game-map.cjs`. */
const SHAPES = {
	coniferTrunk: "M0 3V6",
	conifer: "M0 -14L3.5 -6H2L5.5 0H3.5L7 4H-7L-3.5 0H-5.5L-2 -6H-3.5Z",
	coniferShade: "M.5 -11L2.8 -6H1.5L4.6 0H2.6L5.5 3.5H1Z",
	leafTrunk: "M0 2V6.5",
	leaf: "M-6.5 -1C-8.5 -5 -4.5 -7.5 -3.5 -8C-2.5 -12.5 4 -12 4.5 -8C8.5 -7 8 -1.5 5.5 .5C4 3.5 -4.5 3.5 -6.5 -1Z",
	leafShade: "M1.5 2C4.5 2 6.5 -1 6.3 -4.5C6 -1.5 3.5 .5 1.5 2Z",
	hill: "M-44 0C-22 -2 -18 -26 0 -26S26 -2 44 0",
	hatching:
		"M2 -25q3 6 5 12M8 -24q4 6 7 11M13 -21q5 5 9 9M18 -16q6 4 11 7M24 -10q7 3 13 4",
	rock: "M-9 4L-7 -3L-1 -7L4 -5L6 4ZM3 5L6 -2L10 -1L12 5Z",
	rockShade: "M-1 -7L4 -5L6 4H1L2 -2ZM8 -1.500L10 -1L12 5H8Z",
	posts: "M-11 -2V8M11 -2V8",
	counter: "M-10 3H10V7H-10Z",
	tent: "M-14 -1L-10 -10H10L14 -1Z",
	stripes: "M-9 -1L-6.5 -10H-2.5L-3.5 -1ZM3.5 -1L2.5 -10H6.5L9 -1Z",
	valance:
		"M-14 -1q2.3 4 4.7 0q2.3 4 4.7 0q2.3 4 4.6 0q2.3 4 4.7 0q2.3 4 4.7 0q2.3 4 4.6 0",
	hallRoof: "M8 -4L14 -17H36L42 -4V10H8Z",
	hall: "M10 -4H41V12H10Z",
	windows: "M16 1v5M23 1v5M30 1v5",
	courses: "M-28 10h5M-18 15h5M-24 20h5M18 10h5M28 16h5M20 21h5M8 12h4",
	gate: "M-8 24V16Q-3 9 2 16V24Z",
} as const;
type Shape = keyof typeof SHAPES;

/** Read once: a picture has a thousand trees. */
const paths = new Map<Shape, Path2D>();
function shape(name: Shape): Path2D {
	const path = paths.get(name) ?? new Path2D(SHAPES[name]);
	paths.set(name, path);
	return path;
}

function drawConifer(
	context: CanvasRenderingContext2D,
	ink: Ink,
	tree: Glyph,
): void {
	at(context, tree, () => {
		context.strokeStyle = ink("oak-600");
		context.lineWidth = 1.6;
		context.stroke(shape("coniferTrunk"));
		context.fillStyle = ink("green-600", "parchment-300", 0.38);
		context.fill(shape("conifer"));
		context.fillStyle = ink("green-600", "parchment-300", 0.1);
		context.fill(shape("coniferShade"));
		context.strokeStyle = ink("ink");
		context.lineWidth = 0.9;
		context.stroke(shape("conifer"));
	});
}

function drawLeafTree(
	context: CanvasRenderingContext2D,
	ink: Ink,
	tree: Glyph,
): void {
	at(context, tree, () => {
		context.strokeStyle = ink("oak-600");
		context.lineWidth = 1.8;
		context.stroke(shape("leafTrunk"));
		context.fillStyle = ink("green-600", "parchment-300", 0.42);
		context.fill(shape("leaf"));
		context.fillStyle = ink("green-600", "heraldic-gold", 0.12);
		context.fill(shape("leafShade"));
		context.strokeStyle = ink("ink");
		context.lineWidth = 0.9;
		context.stroke(shape("leaf"));
	});
}

function drawHill(
	context: CanvasRenderingContext2D,
	ink: Ink,
	hill: Glyph,
): void {
	at(context, hill, () => {
		context.strokeStyle = ink("ink", "oak-600", 0.5);
		context.lineWidth = 1.4;
		context.stroke(shape("hill"));
		context.lineWidth = 1;
		context.stroke(shape("hatching"));
	});
}

function drawRocks(
	context: CanvasRenderingContext2D,
	ink: Ink,
	rock: LandPlan["rocks"][number],
): void {
	at(context, { ...rock, scale: 1.25 }, () => {
		const [stone, share] = rock.isIron
			? (["madder-600", 0.45] as const)
			: (["limestone-400", 0.35] as const);
		context.fillStyle = ink(stone, "parchment-300", share);
		context.fill(shape("rock"));
		context.fillStyle = ink(stone, "oak-600", 0.3);
		context.fill(shape("rockShade"));
		context.strokeStyle = ink("ink");
		context.lineWidth = 1.1;
		context.stroke(shape("rock"));
	});
}

function drawMarket(
	context: CanvasRenderingContext2D,
	ink: Ink,
	{ x, y }: Point,
): void {
	at(context, { x, y, scale: 1.55 }, () => {
		context.fillStyle = ink("ochre-500", "parchment-300", 0.55);
		context.beginPath();
		context.ellipse(0, 8, 17, 4, 0, 0, Math.PI * 2);
		context.fill();
		context.strokeStyle = ink("oak-600");
		context.lineWidth = 1.8;
		context.stroke(shape("posts"));
		context.strokeStyle = ink("ink");
		context.lineWidth = 1;
		context.fillStyle = ink("oak-600", "parchment-300", 0.35);
		context.fill(shape("counter"));
		context.stroke(shape("counter"));
		context.fillStyle = ink("parchment-100");
		context.fill(shape("tent"));
		context.stroke(shape("tent"));
		context.fillStyle = ink("ochre-500");
		context.fill(shape("stripes"));
		context.fillStyle = ink("parchment-100");
		context.fill(shape("valance"));
		context.stroke(shape("valance"));
	});
}

/** Castle seen from the front, with the colours of its house. */
function drawCastle(
	context: CanvasRenderingContext2D,
	ink: Ink,
	spot: Point,
	house: string,
): void {
	const wall = ink("limestone-400", "parchment-100", 0.7);
	const shade = ink("limestone-400");
	const line = ink("ink");
	const box = (x0: number, x1: number, top: number, bottom: number): Path2D => {
		const outline = new Path2D();
		outline.moveTo(x0, top);
		for (let x = x0; x < x1 - 0.1; x += 4) {
			outline.lineTo(x, top - 3);
			outline.lineTo(Math.min(x1, x + 2), top - 3);
			outline.lineTo(Math.min(x1, x + 2), top);
			outline.lineTo(Math.min(x1, x + 4), top);
		}
		outline.lineTo(x1, bottom);
		outline.lineTo(x0, bottom);
		outline.closePath();
		return outline;
	};
	const paint = (outline: Path2D, color: string) => {
		context.fillStyle = color;
		context.fill(outline);
		context.strokeStyle = line;
		context.lineWidth = 1.3;
		context.stroke(outline);
	};
	const tower = (
		x: number,
		half: number,
		top: number,
		bottom: number,
		hasRoof = false,
	) => {
		paint(box(x - half, x + half, top, bottom), wall);
		context.fillStyle = shade;
		context.fillRect(x + half * 0.25, top, half * 0.7, bottom - top);
		if (!hasRoof) return;
		const roof = new Path2D(
			`M${x - half - 2} ${top - 3}L${x} ${top - 15}L${x + half + 2} ${top - 3}Z`,
		);
		paint(roof, ink("oak-600", "parchment-300", 0.35));
	};
	const flag = (x: number, y: number) => {
		context.strokeStyle = line;
		context.lineWidth = 1.3;
		context.stroke(new Path2D(`M${x} ${y}V${y - 15}`));
		paint(new Path2D(`M${x} ${y - 15}q5 -2 8 0t8 0v8q-5 2 -8 0t-8 0Z`), house);
	};
	at(context, { ...spot, scale: 0.92 }, () => {
		context.fillStyle = ink("green-600", "parchment-300", 0.6);
		context.beginPath();
		context.ellipse(0, 22, 56, 9, 0, 0, Math.PI * 2);
		context.fill();
		tower(-6, 9, -36, 10, true);
		flag(-6, -50);
		paint(shape("hallRoof"), ink("madder-600", "parchment-300", 0.3));
		paint(shape("hall"), wall);
		context.stroke(shape("windows"));
		tower(-42, 8, -14, 22, true);
		paint(box(-34, 40, 4, 24), wall);
		context.strokeStyle = ink("edge");
		context.lineWidth = 0.9;
		context.stroke(shape("courses"));
		tower(20, 7, -6, 25);
		tower(44, 8, -10, 23);
		paint(shape("gate"), ink("oak-600"));
		flag(44, -13);
	});
}
