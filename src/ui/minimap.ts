/** Draws the overview map and translates between its picture and tiles. */
import { t } from "../i18n";
import {
	type GameMap,
	type Houses,
	HUMAN,
	MARKETS,
	type Snapshot,
	STANDARD_HOUSES,
	type StandingBuilding,
	type StandingKind,
	type WallPiece,
} from "../sim/protocol";
import { coursesOf } from "../world/course";
import { houseColors, houseOf } from "./houses";

interface Size {
	width: number;
	height: number;
}
interface Point {
	x: number;
	y: number;
}

/** `picture` is the edge length of the square picture in CSS pixels. */
export function mapToTile(
	map: Size,
	picture: number,
	x: number,
	y: number,
): Point {
	const scale = Math.max(map.width, map.height) / picture;
	const clamp = (value: number, limit: number) =>
		Math.min(limit, Math.max(0, value));
	return {
		x: clamp(x * scale, map.width),
		y: clamp(y * scale, map.height),
	};
}

export function tileToMap(
	map: Size,
	picture: number,
	x: number,
	y: number,
): Point {
	const scale = picture / Math.max(map.width, map.height);
	return { x: x * scale, y: y * scale };
}

/** Tiles that a building reaches beyond its plot on the map, or it would look lost. */
const RIM = 0.2;

/** Square of a building in the picture. */
export function footprint(
	map: Size,
	picture: number,
	corner: Point,
	size: number,
): Point & { size: number } {
	return {
		...tileToMap(map, picture, corner.x - RIM, corner.y - RIM),
		size: tileToMap(map, picture, size + 2 * RIM, 0).x,
	};
}

export interface MapMarks {
	snapshot: Snapshot;
	/** Edge length of a building in tiles. */
	sizeOf(kind: StandingKind): number;
	selectedSquads: ReadonlySet<number>;
	/** Middle of every noted group of own squads, in tiles. */
	groups: readonly (Point & { number: number })[];
	/** Where the name of the river stands, in tiles. */
	riverName: Point | null;
	/** Whose marks these are. Default `STANDARD_HOUSES`. */
	houses?: Houses;
	/** Crests of both houses, as soon as they are loaded. */
	crests: readonly HTMLImageElement[];
	/** Corners of the visible ground, in tiles. */
	view: readonly Point[];
	/** Built ways. */
	ways?: readonly { tiles: readonly Point[]; isReady: boolean }[];
	/** Pieces of walls, gates and towers of both sides. */
	walls?: readonly WallPiece[];
	/** Siege gear of both sides. */
	gear?: readonly (Point & { owner: number })[];
	/** Marker of the keyboard, in tiles. */
	marker: Point | null;
}

/** Sizes in CSS pixels in a picture of 448, the approved size. Smaller pictures shrink them. */
const APPROVED = 448;
const NAME_SIZE = 18;
const CREST = 22;
const NUMBER = 22;
/** From the middle of a castle to its crest, and of a market to its name. */
const CREST_AT = [-29, -17] as const;
/** From the middle of a market to the crest of its house, on the side with more room. */
const RIGHT_AT = [23, -10] as const;
const NAME_BELOW = 21;

export function drawMap(
	canvas: HTMLCanvasElement,
	land: HTMLCanvasElement,
	map: GameMap,
	marks: MapMarks,
): void {
	const context = canvas.getContext("2d");
	const picture = canvas.clientWidth;
	if (!context || picture === 0) return;
	const ratio = window.devicePixelRatio;
	const pixels = Math.round(picture * ratio);
	if (canvas.width !== pixels) {
		canvas.width = pixels;
		canvas.height = pixels;
	}
	const style = getComputedStyle(document.documentElement);
	const color = (token: string) => style.getPropertyValue(token).trim();
	const at = (x: number, y: number) => tileToMap(map, picture, x, y);
	context.setTransform(ratio, 0, 0, ratio, 0, 0);
	context.imageSmoothingQuality = "high";
	context.drawImage(land, 0, 0, picture, picture);

	drawBuiltWays(context, map, picture, marks, color);
	drawWalls(context, map, picture, marks, color);
	drawBuildings(context, map, picture, marks, color);
	drawNames(context, map, picture, marks, color);
	drawGear(context, at, marks, color);
	drawSquads(context, at, marks, color);
	drawNumbers(context, picture, at, marks, color);
	drawView(context, at, marks, color);
}

type Color = (token: string) => string;
type At = (x: number, y: number) => Point;
/** Shrinks less than the picture, or nobody could read it. */
const shrunk = (picture: number) => Math.max(0.8, picture / APPROVED);

/** Widths of a trodden way in the approved picture: the same for built ones. */
const WAY = { edge: 3.2, strip: 1.8 };

/** Finished ways like the trodden ones of the land, the others as dots. */
function drawBuiltWays(
	context: CanvasRenderingContext2D,
	map: GameMap,
	picture: number,
	{ ways = [] }: MapMarks,
	color: Color,
): void {
	const scale = shrunk(picture);
	context.save();
	context.lineJoin = "round";
	for (const isReady of [false, true]) {
		context.beginPath();
		for (const { tiles } of ways.filter((way) => way.isReady === isReady)) {
			for (const { points } of coursesOf(tiles)) {
				const [first, ...rest] = points;
				if (!first) continue;
				const start = tileToMap(map, picture, first.x, first.y);
				context.moveTo(start.x, start.y);
				for (const point of rest.length > 0 ? rest : [first]) {
					const { x, y } = tileToMap(map, picture, point.x, point.y);
					context.lineTo(x, y);
				}
			}
		}
		context.lineCap = isReady ? "square" : "butt";
		context.setLineDash(isReady ? [] : [3 * scale, 2 * scale]);
		context.strokeStyle = color("--oak-600");
		context.lineWidth = WAY.edge * scale;
		context.stroke();
		if (!isReady) continue;
		context.strokeStyle = color("--parchment-300");
		context.lineWidth = WAY.strip * scale;
		context.stroke();
	}
	context.restore();
}

/** Tiles: how wide a wall is on the map, and by how much a tower stands out. */
const WALL = { wide: 0.7, tower: 1.5 };

/** Stone pale, wood brown, towers wider, a gate with a gap. Sites are fainter. */
function drawWalls(
	context: CanvasRenderingContext2D,
	map: GameMap,
	picture: number,
	{ walls = [] }: MapMarks,
	color: Color,
): void {
	const tile = tileToMap(map, picture, 1, 0).x;
	const wide = Math.max(2, tile * WALL.wide);
	const taken = new Set(walls.map(({ x, y }) => `${x} ${y}`));
	const box = (x: number, y: number, w: number, h: number) =>
		context.fillRect(x - w / 2, y - h / 2, w, h);
	context.save();
	// The dark edge of all pieces first, so that it never cuts through a wall.
	for (const rim of [1, 0]) {
		for (const { x, y, part, isUp } of walls) {
			const isWood = part === "palisade" || part === "palisadeGate";
			const at = tileToMap(map, picture, x + 0.5, y + 0.5);
			const ink = isWood ? "--oak-600" : "--parchment-100";
			context.fillStyle = color(rim ? "--ink" : ink);
			context.globalAlpha = isUp ? 1 : 0.5;
			const isTower = part === "tower";
			const thick = (isTower ? Math.max(4, tile * WALL.tower) : wide) + rim * 2;
			box(at.x, at.y, thick, thick);
			for (const [dx, dy] of [
				[1, 0],
				[0, 1],
			] as const) {
				if (!taken.has(`${x + dx} ${y + dy}`)) continue;
				const middle = tileToMap(
					map,
					picture,
					x + 0.5 + dx / 2,
					y + 0.5 + dy / 2,
				);
				const long = tile + rim * 2;
				const across = wide + rim * 2;
				box(middle.x, middle.y, dx ? long : across, dy ? long : across);
			}
			if (!rim && (part === "gate" || part === "palisadeGate")) {
				context.fillStyle = color("--ink");
				box(at.x, at.y, wide * 0.7, wide * 0.7);
			}
		}
	}
	context.restore();
}

/** Not before the picture of the crest is loaded. */
function drawCrest(
	context: CanvasRenderingContext2D,
	crest: HTMLImageElement | undefined,
	{ x, y }: Point,
	scale: number,
): void {
	if (!crest?.complete || crest.naturalWidth === 0) return;
	const wide = CREST * scale;
	const high = (wide * crest.naturalHeight) / crest.naturalWidth;
	context.drawImage(crest, x - wide / 2, y - high / 2, wide, high);
}

function drawBuildings(
	context: CanvasRenderingContext2D,
	map: GameMap,
	picture: number,
	{ snapshot, sizeOf, crests, houses = STANDARD_HOUSES }: MapMarks,
	color: Color,
): void {
	context.lineWidth = 1;
	const isCastle = ({ kind }: StandingBuilding) => kind === "castle";
	// The castles last: nothing covers their crests.
	const inOrder = [
		...snapshot.buildings.filter((building) => !isCastle(building)),
		...snapshot.buildings.filter(isCastle),
	];
	for (const building of inOrder) {
		const size = sizeOf(building.kind);
		if (isCastle(building)) {
			context.globalAlpha = 1;
			// The land shows the castle itself.
			const scale = shrunk(picture);
			const { x, y } = tileToMap(
				map,
				picture,
				building.x + size / 2,
				building.y + size / 2,
			);
			const middle = {
				x: x + CREST_AT[0] * scale,
				y: y + CREST_AT[1] * scale,
			};
			drawCrest(context, crests[building.owner], middle, scale);
			continue;
		}
		const plot = footprint(map, picture, building, size);
		const { fill, edge } = houseColors(houseOf(houses, building.owner));
		context.fillStyle = color(fill);
		context.strokeStyle = color(edge);
		context.globalAlpha = building.progress < 1 ? 0.55 : 1;
		context.fillRect(plot.x, plot.y, plot.size, plot.size);
		context.strokeRect(plot.x, plot.y, plot.size, plot.size);
	}
	context.globalAlpha = 1;
}

function drawNames(
	context: CanvasRenderingContext2D,
	map: GameMap,
	picture: number,
	{ riverName, crests, snapshot: { rights } }: MapMarks,
	color: Color,
): void {
	const size = Math.round(NAME_SIZE * shrunk(picture));
	context.font = `italic 500 ${size}px ${color("--font-serif")}`;
	context.textAlign = "center";
	context.textBaseline = "middle";
	context.lineJoin = "round";
	context.strokeStyle = color("--parchment-100");
	context.lineWidth = 4;
	const scale = shrunk(picture);
	/** Boxes that names must not cover: castles and names already written. */
	const taken = map.castles.map(({ x, y }) => {
		const middle = tileToMap(map, picture, x + 4, y + 4);
		return boxAround(middle.x - 4 * scale, middle.y - 6 * scale, ...CASTLE_BOX);
	});
	const write = (text: string, spots: readonly Point[], ink: string) => {
		const half = context.measureText(text).width / 2 + 3;
		const boxes = spots.map((spot) =>
			boxAround(
				// Names near the edge move into the picture.
				Math.min(picture - half, Math.max(half, spot.x)),
				Math.min(picture - size / 2, Math.max(size / 2, spot.y)),
				half,
				size / 2,
			),
		);
		const best = boxes.reduce((a, b) => (covers(b) < covers(a) ? b : a));
		taken.push(best);
		const [x, y] = [(best.x0 + best.x1) / 2, (best.y0 + best.y1) / 2];
		context.globalAlpha = 0.85;
		context.strokeText(text, x, y);
		context.globalAlpha = 1;
		context.fillStyle = color(ink);
		context.fillText(text, x, y);
	};
	const covers = (box: Box) =>
		taken.reduce((sum, other) => sum + overlap(box, other), 0);
	for (const [i, market] of (map.markets ?? []).entries()) {
		const owner = rights?.markets[i]?.owner ?? null;
		if (owner === null) continue;
		const { x, y } = tileToMap(map, picture, market.x + 0.5, market.y + 0.5);
		const half = (CREST / 2) * scale;
		const [right, left] = [1, -1].map((side) =>
			boxAround(
				Math.min(
					picture - half,
					Math.max(half, x + side * RIGHT_AT[0] * scale),
				),
				Math.max(half * 1.2, y + RIGHT_AT[1] * scale),
				half,
				half * 1.2,
			),
		) as [Box, Box];
		const box = covers(left) < covers(right) ? left : right;
		taken.push(box);
		const middle = { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 };
		drawCrest(context, crests[owner], middle, scale);
	}
	for (const [i, market] of (map.markets ?? []).entries()) {
		const name = MARKETS[i];
		if (!name) continue;
		const text = t(`map.market.${name}`);
		const { x, y } = tileToMap(map, picture, market.x + 0.5, market.y + 0.5);
		const aside = context.measureText(text).width / 2 + 15 * scale;
		write(
			text,
			[
				{ x, y: y + NAME_BELOW * scale },
				{ x: x + aside, y },
				{ x: x - aside, y },
				{ x, y: y - (NAME_BELOW - 2) * scale },
			],
			"--ink",
		);
	}
	if (riverName) {
		context.letterSpacing = "0.12em";
		write(
			t("map.river"),
			[tileToMap(map, picture, riverName.x, riverName.y)],
			"--woad-900",
		);
		context.letterSpacing = "0em";
	}
}

/** Half width and half height of a drawn castle with its crest. */
const CASTLE_BOX = [36, 24] as const;

interface Box {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}

const boxAround = (x: number, y: number, wide: number, high: number): Box => ({
	x0: x - wide,
	y0: y - high,
	x1: x + wide,
	y1: y + high,
});

function overlap(a: Box, b: Box): number {
	const wide = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
	const high = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
	return Math.max(0, wide) * Math.max(0, high);
}

/** Half the edge of a mark for gear. It lies below its squad, so it stands out around it. */
const GEAR_MARK = 6;

/** Gear is a frame with a cross of beams, in the colour of its house. */
function drawGear(
	context: CanvasRenderingContext2D,
	at: At,
	{ gear = [], houses = STANDARD_HOUSES }: MapMarks,
	color: Color,
): void {
	for (const { x, y, owner } of gear) {
		const { x: left, y: top } = at(x, y);
		const { fill, edge } = houseColors(houseOf(houses, owner));
		for (const [ink, width] of [
			[color(edge), 5],
			[color(fill), 2],
		] as const) {
			context.beginPath();
			context.rect(
				left - GEAR_MARK,
				top - GEAR_MARK,
				GEAR_MARK * 2,
				GEAR_MARK * 2,
			);
			context.moveTo(left - GEAR_MARK, top - GEAR_MARK);
			context.lineTo(left + GEAR_MARK, top + GEAR_MARK);
			context.moveTo(left + GEAR_MARK, top - GEAR_MARK);
			context.lineTo(left - GEAR_MARK, top + GEAR_MARK);
			context.strokeStyle = ink;
			context.lineWidth = width;
			context.stroke();
		}
	}
}

function drawSquads(
	context: CanvasRenderingContext2D,
	at: At,
	{ snapshot, selectedSquads, houses = STANDARD_HOUSES }: MapMarks,
	color: Color,
): void {
	// Squads are round for the own house and pointed for the opponent, not only coloured.
	for (const squad of snapshot.squads) {
		const { x, y } = at(squad.x, squad.y);
		const own = squad.owner === HUMAN;
		const radius = selectedSquads.has(squad.id) ? 7 : 5;
		context.beginPath();
		if (own) context.arc(x, y, radius, 0, Math.PI * 2);
		else {
			context.moveTo(x, y - radius);
			context.lineTo(x + radius, y + radius);
			context.lineTo(x - radius, y + radius);
			context.closePath();
		}
		const { fill, edge } = houseColors(houseOf(houses, squad.owner));
		context.fillStyle = color(fill);
		context.strokeStyle = color(edge);
		context.lineWidth = 2;
		context.fill();
		context.stroke();
	}
}

/** The numbers of the noted groups above their squads, so that nothing hides the squads. */
function drawNumbers(
	context: CanvasRenderingContext2D,
	picture: number,
	at: At,
	{ groups }: MapMarks,
	color: Color,
): void {
	const size = NUMBER * shrunk(picture);
	context.font = `800 ${Math.round(size * 0.72)}px ${color("--font-sans")}`;
	context.textAlign = "center";
	context.textBaseline = "middle";
	for (const group of groups) {
		const { x, y } = at(group.x, group.y);
		const top = Math.max(2, y - size - 9);
		const left = Math.min(picture - size - 2, Math.max(2, x - size / 2));
		context.beginPath();
		context.roundRect(left, top, size, size, 4);
		context.lineWidth = 4;
		context.strokeStyle = color("--parchment-100");
		context.stroke();
		context.fillStyle = color("--woad-600");
		context.fill();
		context.lineWidth = 1;
		context.strokeStyle = color("--ink");
		context.stroke();
		context.fillStyle = color("--parchment-100");
		context.fillText(String(group.number), left + size / 2, top + size / 2 + 1);
	}
}

function drawView(
	context: CanvasRenderingContext2D,
	at: At,
	{ view, marker }: MapMarks,
	color: Color,
): void {
	if (view.length > 2) {
		context.beginPath();
		for (const corner of view) {
			const { x, y } = at(corner.x, corner.y);
			context.lineTo(x, y);
		}
		context.closePath();
		context.lineWidth = 3.5;
		context.strokeStyle = color("--ink");
		context.stroke();
		context.lineWidth = 1.8;
		context.strokeStyle = color("--parchment-100");
		context.stroke();
	}
	if (marker) {
		const { x, y } = at(marker.x, marker.y);
		context.lineWidth = 2;
		context.strokeStyle = color("--madder-600");
		context.beginPath();
		context.moveTo(x - 9, y);
		context.lineTo(x + 9, y);
		context.moveTo(x, y - 9);
		context.lineTo(x, y + 9);
		context.stroke();
	}
}
