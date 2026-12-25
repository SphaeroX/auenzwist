/** Draws the overview map and translates between its picture and tiles. */
import {
	type BuildingKind,
	type GameMap,
	HUMAN,
	type Snapshot,
	TERRAINS,
	type Terrain,
} from "../sim/protocol";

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

/** Design tokens, or a mix of two of them. */
const COLORS: Record<Terrain, [token: string, mixed?: string]> = {
	grass: ["--parchment-300"],
	water: ["--woad-600", "--woad-100"],
	ford: ["--woad-100"],
	bridge: ["--oak-600"],
	forest: ["--green-600", "--parchment-300"],
	stone: ["--limestone-400"],
	iron: ["--iron-600"],
};

function tokenColor(style: CSSStyleDeclaration, token: string): number[] {
	const hex = style.getPropertyValue(token).trim().slice(1);
	return [0, 2, 4].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
}

/** The ground never changes, so it is painted once, one pixel per tile. */
export function paintGround(map: GameMap): HTMLCanvasElement {
	const canvas = document.createElement("canvas");
	canvas.width = map.width;
	canvas.height = map.height;
	const context = canvas.getContext("2d");
	if (!context) return canvas;
	const style = getComputedStyle(document.documentElement);
	const palette = TERRAINS.map((terrain) => {
		const [first, second = first] = COLORS[terrain];
		const other = tokenColor(style, second);
		return tokenColor(style, first).map(
			(part, i) => part * 0.65 + (other[i] ?? 0) * 0.35,
		);
	});
	const image = context.createImageData(map.width, map.height);
	map.terrain.forEach((terrain, i) => {
		image.data.set([...(palette[terrain] ?? [0, 0, 0]), 255], i * 4);
	});
	context.putImageData(image, 0, 0);
	return canvas;
}

export interface MapMarks {
	snapshot: Snapshot;
	/** Edge length of a building in tiles. */
	sizeOf(kind: BuildingKind): number;
	selectedSquads: ReadonlySet<number>;
	/** Corners of the visible ground, in tiles. */
	view: readonly Point[];
	/** Marker of the keyboard, in tiles. */
	marker: Point | null;
}

export function drawMap(
	canvas: HTMLCanvasElement,
	ground: HTMLCanvasElement,
	map: GameMap,
	{ snapshot, sizeOf, selectedSquads, view, marker }: MapMarks,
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
	const house = (owner: number) =>
		color(owner === HUMAN ? "--house-binsenfurt" : "--house-sturmhut");
	const at = (x: number, y: number) => tileToMap(map, picture, x, y);

	context.setTransform(ratio, 0, 0, ratio, 0, 0);
	context.imageSmoothingEnabled = true;
	context.drawImage(ground, 0, 0, picture, picture);

	context.lineWidth = 1;
	context.strokeStyle = color("--parchment-100");
	for (const building of snapshot.buildings) {
		const { x, y, size } = footprint(
			map,
			picture,
			building,
			sizeOf(building.kind),
		);
		context.fillStyle = house(building.owner);
		context.globalAlpha = building.progress < 1 ? 0.55 : 1;
		context.fillRect(x, y, size, size);
		context.strokeRect(x, y, size, size);
	}
	context.globalAlpha = 1;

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
		context.fillStyle = house(squad.owner);
		context.lineWidth = 2;
		context.fill();
		context.stroke();
	}

	if (view.length > 2) {
		context.beginPath();
		for (const corner of view) {
			const { x, y } = at(corner.x, corner.y);
			context.lineTo(x, y);
		}
		context.closePath();
		context.lineWidth = 3;
		context.strokeStyle = color("--ink");
		context.stroke();
		context.lineWidth = 1.5;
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
