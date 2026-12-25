/** Flat stand-in for the 3D view: everything the interface needs, seen from above. */
import {
	HUMAN,
	type Snapshot,
	TERRAINS,
	type Terrain,
} from "../../src/sim/protocol";
import type {
	CreateWorldView,
	Pick,
	Preview,
	Selection,
} from "../../src/world/view";

const COLORS: Record<Terrain, string> = {
	grass: "#8a9a5b",
	water: "#5b7f95",
	ford: "#9db4b8",
	bridge: "#6b4a2e",
	forest: "#4a5c32",
	stone: "#b9ae98",
	iron: "#7b5a48",
};

export const createWorldView: CreateWorldView = async ({
	canvas,
	map,
	definitions,
}) => {
	const context = canvas.getContext("2d");
	if (!context) throw new Error("no 2D context");
	let snapshot: Snapshot | null = null;
	let selection: Selection = { buildings: [], squads: [] };
	let preview: Preview | null = null;
	let crosshair: { x: number; y: number } | null = null;
	const eye = { x: map.width / 2, y: map.height / 2, angle: 0, zoom: 0.45 };
	const scale = () => 8 + eye.zoom * 60;
	const size = (kind: string) =>
		definitions.buildings.find((b) => b.kind === kind)?.size ?? 2;
	const toScreen = (x: number, y: number) => {
		const [dx, dy] = [(x - eye.x) * scale(), (y - eye.y) * scale()];
		const [c, s] = [Math.cos(eye.angle), Math.sin(eye.angle)];
		return {
			x: canvas.clientWidth / 2 + dx * c + dy * s,
			y: canvas.clientHeight / 2 - dx * s + dy * c,
		};
	};
	const groundAt = (x: number, y: number) => {
		const dx = (x - canvas.clientWidth / 2) / scale();
		const dy = (y - canvas.clientHeight / 2) / scale();
		const [c, s] = [Math.cos(eye.angle), Math.sin(eye.angle)];
		return { x: eye.x + dx * c - dy * s, y: eye.y + dx * s + dy * c };
	};
	const box = (x: number, y: number, edge: number, color: string) => {
		context.fillStyle = color;
		context.beginPath();
		for (const [dx = 0, dy = 0] of [
			[0, 0],
			[edge, 0],
			[edge, edge],
			[0, edge],
		]) {
			const p = toScreen(x + dx, y + dy);
			context.lineTo(p.x, p.y);
		}
		context.closePath();
		context.fill();
	};
	return {
		setSnapshot(next) {
			snapshot = next;
		},
		render() {
			canvas.width = canvas.clientWidth;
			canvas.height = canvas.clientHeight;
			map.terrain.forEach((terrain, i) => {
				const [x, y] = [i % map.width, Math.floor(i / map.width)];
				const p = toScreen(x, y);
				const margin = scale() * 2;
				if (p.x < -margin || p.x > canvas.width + margin) return;
				if (p.y < -margin || p.y > canvas.height + margin) return;
				box(x, y, 1.03, COLORS[TERRAINS[terrain] ?? "grass"]);
			});
			for (const b of snapshot?.buildings ?? []) {
				const color = b.owner === HUMAN ? "#27496d" : "#8e2a23";
				if (selection.buildings.includes(b.id)) {
					box(b.x - 0.2, b.y - 0.2, size(b.kind) + 0.4, "#f8f1e0");
				}
				box(b.x, b.y, size(b.kind), b.progress < 1 ? `${color}88` : color);
				const p = toScreen(b.x, b.y);
				context.fillStyle = "#fff";
				context.fillText(b.kind, p.x + 4, p.y + 14);
			}
			for (const s of snapshot?.squads ?? []) {
				const p = toScreen(s.x, s.y);
				context.beginPath();
				context.arc(p.x, p.y, 14, 0, 7);
				context.fillStyle = s.owner === HUMAN ? "#27496d" : "#8e2a23";
				context.fill();
				context.lineWidth = selection.squads.includes(s.id) ? 4 : 1;
				context.strokeStyle = "#f8f1e0";
				context.stroke();
				context.fillStyle = "#fff";
				context.fillText(String(s.figures), p.x - 6, p.y + 4);
			}
			if (preview) {
				const color = preview.allowed ? "#4a5c32cc" : "#8e2a23cc";
				box(preview.x, preview.y, size(preview.building), color);
			}
			if (crosshair) {
				const p = toScreen(crosshair.x, crosshair.y);
				context.strokeStyle = "#fff";
				context.strokeRect(p.x - 10, p.y - 10, 20, 20);
			}
		},
		resize() {},
		setSelection(next) {
			selection = next;
		},
		setPreview(next) {
			preview = next;
		},
		showOrder() {},
		setCrosshair(next) {
			crosshair = next;
		},
		pick(screenX, screenY, passOwn): Pick {
			const { x, y } = groundAt(screenX, screenY);
			const squad = snapshot?.squads.find(
				(s) =>
					!(passOwn && s.owner === 0) &&
					Math.hypot(s.x - x, s.y - y) * scale() < 16,
			);
			if (squad) return { type: "squad", id: squad.id, x: squad.x, y: squad.y };
			const hit = snapshot?.buildings.find((b) => {
				const edge = size(b.kind);
				return x >= b.x && y >= b.y && x < b.x + edge && y < b.y + edge;
			});
			if (hit) return { type: "building", id: hit.id, x, y };
			return { type: "ground", x, y };
		},
		pickSquads(x0, y0, x1, y1) {
			return (snapshot?.squads ?? [])
				.filter((s) => {
					const p = toScreen(s.x, s.y);
					const isInside = p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1;
					return s.owner === HUMAN && isInside;
				})
				.map((s) => s.id);
		},
		groundAt,
		toScreen,
		pan(dx, dy) {
			const { clientWidth: w, clientHeight: h } = canvas;
			const to = groundAt(w / 2 - dx, h / 2 - dy);
			eye.x = to.x;
			eye.y = to.y;
		},
		rotate(radians) {
			eye.angle += radians;
		},
		zoom(amount) {
			eye.zoom = Math.min(1, Math.max(0, eye.zoom + amount));
		},
		lookAt(x, y) {
			eye.x = x;
			eye.y = y;
		},
		camera: () => ({ ...eye }),
		info: () => ({ path: "webgl2", gpu: "flat", quality: "low", frameMs: 16 }),
		dispose() {},
	};
};
