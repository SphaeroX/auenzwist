/** All flat signs in one picture, drawn once at the start. */

import type { House, Houses, TroopKind } from "../sim/protocol";
import { fractalNoise } from "./noise";

const SIZE = 1024;
/** The signs of the later troops need a second sheet to the right. */
const WIDTH = 2048;

/** Place in the atlas as u, v of the lower left corner, then of the upper right one. */
export type Rect = readonly [number, number, number, number];

/** Pixels from the top left. The pictures keep an empty border against bleeding. */
const PLACES = {
	ring: [0, 0, 256, 256],
	line: [256, 0, 256, 64],
	plate: [256, 64, 64, 64],
	soft: [320, 64, 64, 64],
	allowed: [512, 0, 128, 128],
	blocked: [640, 0, 128, 128],
	move: [768, 0, 256, 256],
	attack: [0, 256, 256, 256],
	crosshair: [256, 128, 256, 256],
	smoke: [512, 128, 128, 128],
	flame: [640, 128, 128, 128],
	flame2: [512, 256, 128, 128],
	cloth0: [640, 256, 192, 128],
	cloth1: [832, 256, 192, 128],
	halo: [256, 384, 128, 192],
	crest0: [384, 384, 144, 168],
	crest1: [528, 384, 144, 168],
	spearman0: [0, 576, 128, 192],
	archer0: [128, 576, 128, 192],
	footKnight0: [256, 576, 128, 192],
	spearman1: [384, 576, 128, 192],
	archer1: [512, 576, 128, 192],
	footKnight1: [640, 576, 128, 192],
	gripRest: [0, 768, 128, 128],
	gripRestHover: [128, 768, 128, 128],
	gripActive: [256, 768, 128, 128],
	gripActiveHover: [384, 768, 128, 128],
	gripHeld: [512, 768, 128, 128],
	gripFocus: [640, 768, 128, 128],
	signFree: [768, 768, 128, 128],
	signBlocked: [896, 768, 128, 128],
	hatched: [0, 896, 128, 128],
	ruts: [128, 896, 256, 128],
	dash: [384, 896, 256, 64],
	stroke: [384, 960, 256, 32],
	signWater: [768, 896, 128, 128],
	sapper0: [1024, 0, 128, 192],
	shieldBearer0: [1152, 0, 128, 192],
	mountedKnight0: [1280, 0, 128, 192],
	sapper1: [1408, 0, 128, 192],
	shieldBearer1: [1536, 0, 128, 192],
	mountedKnight1: [1664, 0, 128, 192],
	signHigher: [1792, 0, 128, 128],
	signFlee: [1920, 0, 128, 128],
	signWarning: [1024, 192, 128, 128],
	signFall: [1152, 192, 128, 128],
	signMend: [1280, 192, 128, 128],
	signPush: [1408, 192, 128, 128],
	signStones: [1536, 192, 128, 128],
	signRoof: [1664, 192, 128, 128],
	signDouse: [1792, 192, 128, 128],
	clockFire: [1024, 320, 256, 144],
	clockBees: [1280, 320, 256, 144],
	planned: [1536, 320, 128, 128],
	refused: [1664, 320, 128, 128],
	digit0: [1024, 480, 40, 64],
	digit1: [1064, 480, 40, 64],
	digit2: [1104, 480, 40, 64],
	digit3: [1144, 480, 40, 64],
	digit4: [1184, 480, 40, 64],
	digit5: [1224, 480, 40, 64],
	digit6: [1264, 480, 40, 64],
	digit7: [1304, 480, 40, 64],
	digit8: [1344, 480, 40, 64],
	digit9: [1384, 480, 40, 64],
	colon: [1424, 480, 40, 64],
} as const satisfies Record<string, readonly [number, number, number, number]>;
export type SpriteName = keyof typeof PLACES;

export const SPRITES = Object.fromEntries(
	Object.entries(PLACES).map(([name, [x, y, w, h]]): [string, Rect] => [
		name,
		[(x + 1) / WIDTH, (y + h - 1) / SIZE, (x + w - 1) / WIDTH, (y + 1) / SIZE],
	]),
) as Record<SpriteName, Rect>;

const CHALK = "#f6efdd";
const INK = "#2a211b";
const ALLOWED = "#5f7a38";
const BLOCKED = "#9c3228";
const WOAD = "#27496d";
const WOAD_DARK = "#13283d";
const MADDER = "#8e2a23";
/** Fields of the crests, as the tokens `--house-…`. */
const TINCTURES: Record<House, string> = {
	garbenau: "#3f5b2e",
	sturmhut: "#8e2a23",
	binsenfurt: "#27496d",
	quendelstein: "#e3ded2",
};

type Pen = CanvasRenderingContext2D;

/** Chalk stroke with a fine dark edge, readable on meadow and on stone. */
function chalk(pen: Pen, width: number, color: string, path: () => void): void {
	pen.lineCap = "round";
	pen.lineJoin = "round";
	pen.beginPath();
	path();
	pen.strokeStyle = "rgba(42,33,27,0.55)";
	pen.lineWidth = width + 7;
	pen.stroke();
	pen.strokeStyle = color;
	pen.lineWidth = width;
	pen.stroke();
}

function shieldPath(pen: Pen): void {
	// Outline of the crests, 240 x 280.
	pen.beginPath();
	pen.moveTo(18, 16);
	pen.bezierCurveTo(52, 18, 188, 18, 222, 16);
	pen.bezierCurveTo(225, 112, 200, 210, 120, 266);
	pen.bezierCurveTo(40, 210, 15, 112, 18, 16);
	pen.closePath();
}

export function signOf(kind: TroopKind, owner: number): SpriteName {
	return `${kind}${owner === 0 ? 0 : 1}`;
}

/** What a side carries. */
interface Arms {
	house: House;
	/** `null` while its file is missing. */
	crest: CanvasImageSource | null;
}

const TROOP_SIGNS: Record<TroopKind, (pen: Pen) => void> = {
	spearman(pen) {
		pen.moveTo(-34, 0);
		pen.lineTo(18, 0);
		pen.moveTo(16, -8);
		pen.lineTo(36, 0);
		pen.lineTo(16, 8);
		pen.closePath();
	},
	archer(pen) {
		pen.moveTo(-6, -16);
		pen.quadraticCurveTo(26, 0, -6, 16);
		pen.closePath();
		pen.moveTo(-28, 0);
		pen.lineTo(30, 0);
		pen.moveTo(22, -6);
		pen.lineTo(31, 0);
		pen.lineTo(22, 6);
	},
	footKnight(pen) {
		pen.moveTo(-34, 0);
		pen.lineTo(-20, 0);
		pen.moveTo(-18, -12);
		pen.lineTo(-18, 12);
		pen.moveTo(-18, -3);
		pen.lineTo(26, -3);
		pen.lineTo(35, 0);
		pen.lineTo(26, 3);
		pen.lineTo(-18, 3);
	},
	// Axe and spade, crossed.
	sapper(pen) {
		pen.moveTo(-26, 15);
		pen.lineTo(22, -12);
		pen.moveTo(12, -17);
		pen.quadraticCurveTo(28, -22, 31, -7);
		pen.lineTo(20, -5);
		pen.closePath();
		pen.moveTo(26, 15);
		pen.lineTo(-16, -9);
		pen.moveTo(-13, -14);
		pen.lineTo(-29, -19);
		pen.lineTo(-22, -4);
		pen.closePath();
	},
	// Tall shield with its boss.
	shieldBearer(pen) {
		pen.moveTo(-15, -17);
		pen.lineTo(15, -17);
		pen.lineTo(15, 6);
		pen.quadraticCurveTo(11, 15, 0, 18);
		pen.quadraticCurveTo(-11, 15, -15, 6);
		pen.closePath();
		pen.moveTo(4, -2);
		pen.arc(0, -2, 4, 0, 7);
	},
	// Head and neck of a horse.
	mountedKnight(pen) {
		pen.moveTo(-15, 18);
		pen.quadraticCurveTo(-15, -8, 2, -14);
		pen.lineTo(5, -20);
		pen.lineTo(9, -12);
		pen.lineTo(25, 1);
		pen.lineTo(20, 8);
		pen.lineTo(5, 3);
		pen.quadraticCurveTo(3, 10, 11, 18);
		pen.closePath();
	},
};

function drawSign(pen: Pen, troop: TroopKind, { house, crest }: Arms): void {
	pen.save();
	pen.translate(8, 4);
	pen.scale(112 / 240, 112 / 240);
	shieldPath(pen);
	pen.fillStyle = TINCTURES[house];
	pen.fill();
	if (crest) pen.drawImage(crest, 0, 0, 240, 280);
	shieldPath(pen);
	pen.strokeStyle = INK;
	pen.lineWidth = 17;
	pen.stroke();
	pen.strokeStyle = CHALK;
	pen.lineWidth = 8;
	pen.stroke();
	pen.restore();
	// Plate with the sign of the troop.
	pen.beginPath();
	pen.roundRect(16, 134, 96, 50, 7);
	pen.fillStyle = CHALK;
	pen.fill();
	pen.lineWidth = 5;
	pen.strokeStyle = INK;
	pen.stroke();
	pen.save();
	pen.translate(64, 159);
	pen.beginPath();
	TROOP_SIGNS[troop](pen);
	pen.lineWidth = 5;
	pen.lineCap = "round";
	pen.lineJoin = "round";
	pen.stroke();
	pen.restore();
}

interface Grip {
	isActive: boolean;
	ring?: "dashed" | "solid" | "focus";
}

/** Grip at the end of a line, 64 CSS pixels wide with its border. Board: `LineMarks`. */
function drawGrip(pen: Pen, { isActive, ring }: Grip): void {
	pen.translate(64, 64);
	pen.scale(2, 2);
	const circle = (radius: number) => {
		pen.beginPath();
		pen.arc(0, 0, radius, 0, 7);
	};
	if (ring) {
		const isFocus = ring === "focus";
		if (ring === "dashed") pen.setLineDash([9, 5]);
		circle(isFocus ? 24 : isActive ? 25 : 21);
		for (const [color, width] of isFocus
			? ([
					[CHALK, 9],
					[MADDER, 3],
				] as const)
			: ([
					[INK, 5],
					[CHALK, 2.5],
				] as const)) {
			pen.strokeStyle = color;
			pen.lineWidth = width;
			pen.stroke();
		}
		pen.setLineDash([]);
	}
	circle(isActive ? 18 : 13);
	pen.fillStyle = CHALK;
	pen.fill();
	pen.strokeStyle = INK;
	pen.lineWidth = 1.5;
	pen.stroke();
	circle(isActive ? 15 : 5.5);
	pen.fillStyle = ring === "solid" ? WOAD_DARK : WOAD;
	pen.fill();
	if (!isActive) return;
	pen.strokeStyle = pen.fillStyle = CHALK;
	pen.lineWidth = 2.4;
	pen.stroke(new Path2D("M0-6.5V6.5M-6.5 0H6.5"));
	pen.fill(
		new Path2D(
			"M0-11.5 4-6.5H-4ZM0 11.5-4 6.5H4ZM-11.5 0-6.5-4V4ZM11.5 0 6.5 4V-4Z",
		),
	);
}

/** Plate with a point below. The pen then stands where a sign of 32 by 32 begins. */
function drawPlate(pen: Pen): void {
	pen.scale(128 / 54, 128 / 54);
	pen.translate(27, 66);
	pen.fillStyle = CHALK;
	pen.strokeStyle = INK;
	pen.lineWidth = 1;
	for (const path of [
		new Path2D("M-6-23H6L0-14Z"),
		new Path2D(
			"M-18-64H18Q21-64 21-61V-25Q21-22 18-22H-18Q-21-22-21-25V-61Q-21-64-18-64Z",
		),
	]) {
		pen.fill(path);
		pen.stroke(path);
	}
	pen.translate(-16, -59);
}

/** Sign with an icon of the interface. */
function drawIcon(pen: Pen, icon: CanvasImageSource | null): void {
	drawPlate(pen);
	if (icon) pen.drawImage(icon, 0, 0, 32, 32);
}

/** Wide plate, 96 by 54 with its point: the sign at the left, room for the time at the right. */
function drawClock(pen: Pen, icon: CanvasImageSource | null): void {
	pen.scale(256 / 96, 256 / 96);
	pen.fillStyle = CHALK;
	pen.strokeStyle = INK;
	pen.lineWidth = 1;
	for (const path of [
		new Path2D("M42 43H54L48 52Z"),
		new Path2D("M5 2H91Q94 2 94 5V41Q94 44 91 44H5Q2 44 2 41V5Q2 2 5 2Z"),
	]) {
		pen.fill(path);
		pen.stroke(path);
	}
	if (icon) pen.drawImage(icon, 8, 7, 31, 31);
}

function drawDigit(pen: Pen, digit: string): void {
	pen.fillStyle = INK;
	pen.font = '700 58px "Alegreya Sans", "Segoe UI", sans-serif';
	pen.textAlign = "center";
	pen.textBaseline = "alphabetic";
	pen.fillText(digit, 20, 50);
}

/** Tile of a plan on the ground: free ones in woad, others hatched in madder. */
function drawPlan(pen: Pen, isFree: boolean): void {
	pen.fillStyle = isFree ? "rgba(39,73,109,0.34)" : "rgba(142,42,35,0.3)";
	pen.fillRect(4, 4, 120, 120);
	const color = isFree ? WOAD : MADDER;
	if (!isFree) {
		pen.save();
		pen.beginPath();
		pen.rect(4, 4, 120, 120);
		pen.clip();
		pen.strokeStyle = color;
		pen.lineWidth = 9;
		pen.beginPath();
		for (let x = -128; x < 128; x += 30) {
			pen.moveTo(x, 128);
			pen.lineTo(x + 128, 0);
		}
		pen.stroke();
		pen.restore();
	}
	pen.strokeStyle = color;
	pen.lineWidth = 12;
	pen.strokeRect(10, 10, 108, 108);
}

/** Hill with an arrow upwards: this squad stands higher. */
function drawHigher(pen: Pen): void {
	drawPlate(pen);
	pen.fillStyle = "#4a5c32";
	pen.fill(new Path2D("M1 29.5Q9 29 14 21Q18 15.5 22 21Q26 28.5 31 29.5Z"));
	pen.strokeStyle = "#4a5c32";
	pen.lineCap = pen.lineJoin = "round";
	pen.lineWidth = 4;
	pen.stroke(new Path2D("M17 13V3.5M10.5 9L17 2.5L23.5 9"));
}

/** White flag: this squad flees. */
function drawFlee(pen: Pen): void {
	drawPlate(pen);
	pen.lineCap = pen.lineJoin = "round";
	pen.strokeStyle = INK;
	pen.lineWidth = 2.6;
	pen.stroke(new Path2D("M7 2.5V30"));
	pen.fillStyle = MADDER;
	const cloth = new Path2D(
		"M7 4Q14 0 19 4T30 4L25.5 11L30 18Q24 22 19 18T7 18Z",
	);
	pen.fill(cloth);
	pen.lineWidth = 1.6;
	pen.stroke(cloth);
}

/** May be built, but locks somebody in. As `warning.svg` of the interface. */
function drawWarning(pen: Pen): void {
	drawPlate(pen);
	pen.lineCap = pen.lineJoin = "round";
	pen.fillStyle = pen.strokeStyle = "#6e4a12";
	pen.lineWidth = 3;
	const board = new Path2D("M16 3.500L29.500 28H2.500Z");
	pen.fill(board);
	pen.stroke(board);
	pen.strokeStyle = CHALK;
	pen.lineWidth = 3.4;
	pen.stroke(new Path2D("M16 11.500V18.500M16 23.900V24"));
}

/** Breach in a wall. As `wall-fall.svg` of the interface. */
function drawFall(pen: Pen): void {
	drawPlate(pen);
	pen.lineCap = pen.lineJoin = "round";
	pen.strokeStyle = INK;
	pen.lineWidth = 1.5;
	const paint = (color: string, outline: string): void => {
		const shape = new Path2D(outline);
		pen.fillStyle = color;
		pen.fill(shape);
		pen.stroke(shape);
	};
	paint(
		"#b9af98",
		"M2 29.500V8H5V5H8V8H9.500L11 15L9 20L12.500 25L11 29.500ZM30 29.500V8H27V5H24V8H22.500L21 14L23.500 19L20 24L22 29.500Z",
	);
	paint("#8f8570", "M9 29.500L11.500 25.500H15L16.500 23L20 25L22.500 29.500Z");
	pen.strokeStyle = MADDER;
	pen.lineWidth = 3;
	pen.stroke(new Path2D("M16 4V18M12 14L16 18.300L20 14"));
}

/** A wall is being mended. As `wall-mend.svg` of the interface. */
function drawMend(pen: Pen): void {
	drawPlate(pen);
	pen.lineCap = pen.lineJoin = "round";
	pen.strokeStyle = INK;
	pen.lineWidth = 1.5;
	const paint = (color: string, outline: string): void => {
		const shape = new Path2D(outline);
		pen.fillStyle = color;
		pen.fill(shape);
		pen.stroke(shape);
	};
	paint(
		"#b9af98",
		"M2 29.500V15H9.500V12.500H13L15 17L18.500 19.500L21 16L23.500 14V11H30V29.500Z",
	);
	pen.stroke(new Path2D("M2 22H30M9 22V29.500M22 22V29.500M10 15V22"));
	paint("#a4acae", "M12.500 3H22V8H12.500Z");
	pen.lineWidth = 3.4;
	pen.stroke(new Path2D("M17 8V15.500"));
}

/** Pail of water: this house gets some. As `folk-water.svg` of the interface. */
function drawWater(pen: Pen): void {
	drawPlate(pen);
	pen.strokeStyle = INK;
	pen.lineJoin = "round";
	pen.lineWidth = 1.7;
	pen.stroke(new Path2D("M6.5 12.5C7 -.5 25 -.5 25.5 12.5"));
	pen.lineWidth = 1.2;
	for (const [color, path] of [
		["#7A5736", "M6 13H26L23.8 29H8.2Z"],
		["#4B5054", "M6.3 16.5H25.7L25.3 19.5H6.7ZM7.7 25H24.3L24 27.7H8Z"],
		["#27496D", "M6 13C6 10.3 26 10.3 26 13C26 15.7 6 15.7 6 13Z"],
	] as const) {
		pen.fillStyle = color;
		pen.fill(new Path2D(path));
		pen.stroke(new Path2D(path));
	}
}

/** May the line lie here? 54 CSS pixels wide with its border. */
function drawVerdict(pen: Pen, isFree: boolean): void {
	drawPlate(pen);
	pen.fillStyle = isFree ? "#4a5c32" : MADDER;
	pen.fill(
		new Path2D(
			isFree
				? "M3.5 3.5H28.5C28.8 14.5 25.5 23.5 16 29.8C6.5 23.5 3.2 14.5 3.5 3.5Z"
				: "M10.2 2H21.8L30 10.2V21.8L21.8 30H10.2L2 21.8V10.2Z",
		),
	);
	pen.strokeStyle = CHALK;
	pen.lineCap = pen.lineJoin = "round";
	pen.lineWidth = isFree ? 3.2 : 4;
	pen.stroke(
		new Path2D(
			isFree ? "M9.4 14.2L14.4 19.4L23 9.4" : "M10 10L22 22M22 10L10 22",
		),
	);
}

/** Round cloud with a soft, uneven edge. */
function drawCloud(
	pen: Pen,
	size: number,
	seed: number,
	color: (heat: number, up: number) => readonly [number, number, number],
	flame: boolean,
): void {
	const image = pen.createImageData(size, size);
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			const u = (x / size) * 2 - 1;
			const v = (y / size) * 2 - 1;
			const noise = fractalNoise(
				x / 22 + seed,
				y / (flame ? 40 : 22) + seed,
				4,
			);
			const up = 1 - (v + 1) / 2;
			// Tongues sway, split at the tip and fade out; none ends in a clean point.
			const sway = flame
				? (fractalNoise(y / 30 + seed * 3, seed, 2) - 0.5) * 1.1 * up
				: 0;
			const wide = flame ? 0.7 * (1 - up) ** 0.5 + 0.08 : 1;
			const from = Math.hypot((u - sway) / wide, flame ? v * 0.95 : v);
			const torn = flame ? 1.1 + 1.3 * up : 1.5;
			const heat = Math.max(0, 1 - from) * 1.7 + (noise - 0.5) * torn;
			const fade = flame ? Math.min(1, (1 - up) * 2.2) * 0.92 : 1;
			const alpha =
				Math.max(0, Math.min(1, heat * (flame ? 1.7 : 1.6))) *
				(from < 1 ? fade : 0);
			const edge = Math.min(1, Math.max(0, (1 - from) * (flame ? 2.6 : 5)));
			const [r, g, b] = color(heat, up);
			image.data.set([r, g, b, alpha * edge * 255], (y * size + x) * 4);
		}
	}
	// `putImageData` ignores the transform, therefore a detour.
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = size;
	canvas.getContext("2d")?.putImageData(image, 0, 0);
	pen.drawImage(canvas, 0, 0);
}

function drawAll(
	pen: Pen,
	arms: readonly [Arms, Arms],
	icons: readonly (CanvasImageSource | null)[],
): Record<SpriteName, () => void> {
	const ringOf = (radius: number) => () => pen.arc(128, 128, radius, 0, 7);
	const sign = (troop: TroopKind, side: 0 | 1) => () =>
		drawSign(pen, troop, arms[side]);
	const shield = (side: 0 | 1) => () => {
		const { house, crest } = arms[side];
		pen.scale(0.6, 0.6);
		shieldPath(pen);
		pen.fillStyle = TINCTURES[house];
		pen.fill();
		if (crest) pen.drawImage(crest, 0, 0, 240, 280);
		shieldPath(pen);
		// The light field would melt into a light edge.
		pen.strokeStyle = house === "quendelstein" ? INK : CHALK;
		pen.lineWidth = 7;
		pen.stroke();
	};
	const cloth = (side: 0 | 1) => () => {
		const { house, crest } = arms[side];
		pen.fillStyle = TINCTURES[house];
		pen.fillRect(0, 0, 192, 128);
		// Field of the crest without its edge.
		if (crest) {
			pen.translate(96, 62);
			pen.scale(0.62, 0.56);
			pen.translate(-120, -128);
			pen.save();
			pen.translate(120, 130);
			pen.scale(0.91, 0.91);
			pen.translate(-120, -130);
			shieldPath(pen);
			pen.restore();
			pen.clip();
			pen.drawImage(crest, 0, 0, 240, 280);
		}
	};
	return {
		ring: () => chalk(pen, 17, CHALK, ringOf(108)),
		line() {
			chalk(pen, 17, CHALK, () => {
				pen.moveTo(-20, 32);
				pen.lineTo(276, 32);
			});
		},
		signPush: () => drawIcon(pen, icons[0] ?? null),
		signStones: () => drawIcon(pen, icons[1] ?? null),
		signRoof: () => drawIcon(pen, icons[2] ?? null),
		signDouse: () => drawIcon(pen, icons[3] ?? null),
		clockFire: () => drawClock(pen, icons[4] ?? null),
		clockBees: () => drawClock(pen, icons[5] ?? null),
		planned: () => drawPlan(pen, true),
		refused: () => drawPlan(pen, false),
		digit0: () => drawDigit(pen, "0"),
		digit1: () => drawDigit(pen, "1"),
		digit2: () => drawDigit(pen, "2"),
		digit3: () => drawDigit(pen, "3"),
		digit4: () => drawDigit(pen, "4"),
		digit5: () => drawDigit(pen, "5"),
		digit6: () => drawDigit(pen, "6"),
		digit7: () => drawDigit(pen, "7"),
		digit8: () => drawDigit(pen, "8"),
		digit9: () => drawDigit(pen, "9"),
		colon: () => drawDigit(pen, ":"),
		plate() {
			pen.fillStyle = "#fff";
			pen.fillRect(0, 0, 64, 64);
		},
		soft() {
			const fade = pen.createRadialGradient(32, 32, 2, 32, 32, 30);
			fade.addColorStop(0, "rgba(255,255,255,1)");
			fade.addColorStop(1, "rgba(255,255,255,0)");
			pen.fillStyle = fade;
			pen.fillRect(0, 0, 64, 64);
		},
		allowed() {
			pen.fillStyle = "rgba(95,122,56,0.5)";
			pen.fillRect(4, 4, 120, 120);
			pen.strokeStyle = CHALK;
			pen.lineWidth = 4;
			pen.strokeRect(6, 6, 116, 116);
			chalk(pen, 9, CHALK, () => {
				pen.moveTo(42, 66);
				pen.lineTo(58, 82);
				pen.lineTo(88, 46);
			});
		},
		blocked() {
			pen.fillStyle = "rgba(142,42,35,0.62)";
			pen.fillRect(4, 4, 120, 120);
			pen.strokeStyle = "rgba(42,33,27,0.45)";
			pen.lineWidth = 7;
			pen.beginPath();
			pen.rect(4, 4, 120, 120);
			pen.clip();
			pen.beginPath();
			for (let x = -100; x < 128; x += 30) {
				pen.moveTo(x, 128);
				pen.lineTo(x + 128, 0);
			}
			pen.stroke();
			chalk(pen, 11, CHALK, () => {
				pen.moveTo(42, 42);
				pen.lineTo(86, 86);
				pen.moveTo(86, 42);
				pen.lineTo(42, 86);
			});
		},
		move() {
			chalk(pen, 14, CHALK, ringOf(100));
			pen.beginPath();
			pen.arc(128, 128, 20, 0, 7);
			pen.fillStyle = CHALK;
			pen.fill();
			pen.lineWidth = 5;
			pen.strokeStyle = ALLOWED;
			pen.stroke();
		},
		attack() {
			chalk(pen, 14, BLOCKED, ringOf(100));
			// Two crossed swords.
			for (const side of [-1, 1]) {
				chalk(pen, 11, CHALK, () => {
					pen.moveTo(128 - side * 52, 180);
					pen.lineTo(128 + side * 52, 76);
					pen.moveTo(128 - side * 54, 148);
					pen.lineTo(128 - side * 22, 176);
				});
			}
		},
		crosshair() {
			chalk(pen, 12, CHALK, () => {
				pen.arc(128, 128, 62, 0, 7);
				for (const [x, y] of [
					[0, 1],
					[1, 0],
					[0, -1],
					[-1, 0],
				] as const) {
					pen.moveTo(128 + x * 40, 128 + y * 40);
					pen.lineTo(128 + x * 112, 128 + y * 112);
				}
			});
		},
		smoke: () => drawCloud(pen, 128, 3, () => [255, 255, 255], false),
		flame: () =>
			drawCloud(
				pen,
				128,
				40,
				(heat, up) => [
					255,
					70 + 135 * Math.min(1, heat) * (1 - up * 0.75),
					18 + 70 * Math.max(0, heat - 0.6),
				],
				true,
			),
		flame2: () =>
			drawCloud(
				pen,
				128,
				71,
				(heat, up) => [
					255,
					60 + 135 * Math.min(1, heat) * (1 - up * 0.75),
					14 + 70 * Math.max(0, heat - 0.6),
				],
				true,
			),
		cloth0: cloth(0),
		cloth1: cloth(1),
		crest0: shield(0),
		crest1: shield(1),
		halo() {
			pen.beginPath();
			pen.roundRect(5, 5, 118, 182, 18);
			pen.fillStyle = CHALK;
			pen.fill();
		},
		spearman0: sign("spearman", 0),
		archer0: sign("archer", 0),
		footKnight0: sign("footKnight", 0),
		spearman1: sign("spearman", 1),
		archer1: sign("archer", 1),
		footKnight1: sign("footKnight", 1),
		sapper0: sign("sapper", 0),
		shieldBearer0: sign("shieldBearer", 0),
		mountedKnight0: sign("mountedKnight", 0),
		sapper1: sign("sapper", 1),
		shieldBearer1: sign("shieldBearer", 1),
		mountedKnight1: sign("mountedKnight", 1),
		signHigher: () => drawHigher(pen),
		signFlee: () => drawFlee(pen),
		gripRest: () => drawGrip(pen, { isActive: false }),
		gripRestHover: () => drawGrip(pen, { isActive: false, ring: "dashed" }),
		gripActive: () => drawGrip(pen, { isActive: true }),
		gripActiveHover: () => drawGrip(pen, { isActive: true, ring: "dashed" }),
		gripHeld: () => drawGrip(pen, { isActive: true, ring: "solid" }),
		gripFocus: () => drawGrip(pen, { isActive: true, ring: "focus" }),
		signFree: () => drawVerdict(pen, true),
		signBlocked: () => drawVerdict(pen, false),
		signWater: () => drawWater(pen),
		signWarning: () => drawWarning(pen),
		signFall: () => drawFall(pen),
		signMend: () => drawMend(pen),
		hatched() {
			pen.fillStyle = "rgba(142,42,35,0.2)";
			pen.fillRect(0, 0, 128, 128);
			pen.strokeStyle = MADDER;
			pen.lineWidth = 11;
			pen.beginPath();
			// Four stripes per tile, so they go on from one to the next.
			for (let x = -128; x < 144; x += 32) {
				pen.moveTo(x - 16, 144);
				pen.lineTo(x + 128, 0);
			}
			pen.stroke();
		},
		ruts() {
			// Pressed by wheels: darker earth without a hard edge, straight on into the next tile.
			for (const middle of [43, 85]) {
				const shade = pen.createLinearGradient(0, middle - 10, 0, middle + 10);
				shade.addColorStop(0, "rgba(84,58,36,0)");
				shade.addColorStop(0.5, "rgba(84,58,36,0.62)");
				shade.addColorStop(1, "rgba(84,58,36,0)");
				pen.fillStyle = shade;
				pen.fillRect(0, middle - 10, 256, 20);
			}
		},
		dash() {
			pen.lineCap = "butt";
			for (const [color, width] of [
				[INK, 28],
				[CHALK, 17],
			] as const) {
				pen.strokeStyle = color;
				pen.lineWidth = width;
				pen.beginPath();
				for (const x of [22, 150]) {
					pen.moveTo(x, 32);
					pen.lineTo(x + 84, 32);
				}
				pen.stroke();
			}
		},
		stroke() {
			pen.fillStyle = "#fff";
			pen.fillRect(0, 7, 256, 18);
		},
	};
}

/** In the order in which `drawAll` takes them. */
const ICON_FILES = [
	"images/icons/siege-push.svg",
	"images/icons/siege-stones.svg",
	"images/icons/siege-roof.svg",
	"images/icons/welt-geloescht.svg",
	"images/icons/welt-brand.svg",
	"images/icons/siege-bees.svg",
];

/** `null` if the file is missing: the shield then shows its color only. */
async function loadCrest(file: string): Promise<HTMLImageElement | null> {
	const image = new Image();
	image.src = new URL(file, document.baseURI).href;
	try {
		await image.decode();
		return image;
	} catch {
		console.warn(`Crest is missing: ${file}`);
		return null;
	}
}

const armsOf = async (house: House): Promise<Arms> => ({
	house,
	crest: await loadCrest(`images/icons/crest-${house}.svg`),
});

/** Pixels from the top, colors multiplied by their alpha. */
export async function drawAtlas({ own, foe }: Houses): Promise<{
	width: number;
	height: number;
	pixels: Uint8Array<ArrayBuffer>;
}> {
	const arms = await Promise.all([armsOf(own), armsOf(foe)]);
	const canvas = document.createElement("canvas");
	canvas.width = WIDTH;
	canvas.height = SIZE;
	const pen = canvas.getContext("2d", { willReadFrequently: true });
	if (!pen) throw new Error("No 2D canvas");
	const icons = await Promise.all(ICON_FILES.map(loadCrest));
	const drawings = drawAll(pen, arms, icons);
	for (const [name, [x, y, w, h]] of Object.entries(PLACES)) {
		pen.save();
		pen.translate(x, y);
		pen.beginPath();
		pen.rect(0, 0, w, h);
		pen.clip();
		drawings[name as SpriteName]();
		pen.restore();
	}
	const pixels = new Uint8Array(
		pen.getImageData(0, 0, WIDTH, SIZE).data.buffer,
	);
	for (let i = 0; i < pixels.length; i += 4) {
		const alpha = (pixels[i + 3] as number) / 255;
		for (let c = 0; c < 3; c++) {
			pixels[i + c] = Math.round((pixels[i + c] as number) * alpha);
		}
	}
	return { width: WIDTH, height: SIZE, pixels };
}
