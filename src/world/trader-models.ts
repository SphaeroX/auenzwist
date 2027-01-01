/** What research brings to trade: tilts over freight, a cart on land and a market on its day. Metres, front to +z. */
import { IRON, LINEN, OAK, OAK_DARK, PLANKS } from "./building-parts";
import { ModelBuilder, type ModelMesh, type Surface } from "./model-builder";
import { DECK } from "./raft-models";
import {
	CART_WHEEL,
	CART_WHEEL_X,
	face,
	putCarter,
	putStall,
} from "./scenery-models";

/** The tint colors it: grey for strange merchants, else the house. */
const TILT: Surface = { layer: "cloth", house: true };
const CORD: Surface = { layer: "cloth", color: [0.62, 0.54, 0.38] };

/** Vaulted cloth along the z axis, closed at both ends. */
function vault(
	b: ModelBuilder,
	half: number,
	base: number,
	height: number,
	from: number,
	to: number,
): void {
	const parts = 6;
	const at = (i: number): readonly [number, number] => {
		const angle = (i / parts) * Math.PI;
		// Steep sides with a round top.
		const up = Math.sin(angle) ** 0.7;
		return [-Math.cos(angle) * half, base + up * height];
	};
	for (let i = 0; i < parts; i++) {
		const [[x0, y0], [x1, y1]] = [at(i), at(i + 1)];
		const middle = ((i + 0.5) / parts) * Math.PI;
		face(
			b,
			[
				[x0, y0, from],
				[x0, y0, to],
				[x1, y1, to],
				[x1, y1, from],
			],
			[-Math.cos(middle), Math.sin(middle), 0],
			TILT,
			[
				[i * 0.5, from],
				[i * 0.5, to],
				[i * 0.5 + 0.5, to],
				[i * 0.5 + 0.5, from],
			],
		);
	}
	const rim = Array.from({ length: parts + 1 }, (_, i) => at(i));
	for (const [z, out] of [
		[from, -1],
		[to, 1],
	] as const) {
		face(
			b,
			rim.map(([x, y]) => [x, y, z] as const),
			[0, 0, out],
			TILT,
			rim,
		);
	}
	// Ropes hold it down.
	for (const share of [0.2, 0.5, 0.8]) {
		const z = from + (to - from) * share;
		for (let i = 0; i < parts; i++) {
			const [[x0, y0], [x1, y1]] = [at(i), at(i + 1)];
			b.bar([x0, y0, z], [x1, y1, z], 0.035, 4, CORD);
		}
	}
}

/** Cloth over what a strange merchant carries on his raft. */
export function tiltModel(): ModelMesh {
	const b = new ModelBuilder(false);
	vault(b, 1.15, DECK, 1.15, -1.5, 1.9);
	return b.build();
}

/** Two-wheeled cart under a tilt with its carter, without wheels and ox. The axle lies above the origin. */
export function freightCartModel(): ModelMesh {
	const b = new ModelBuilder(false);
	const bed = CART_WHEEL + 0.14;
	b.bar(
		[-CART_WHEEL_X - 0.1, CART_WHEEL, 0],
		[CART_WHEEL_X + 0.1, CART_WHEEL, 0],
		0.06,
		5,
		OAK_DARK,
	);
	b.box([0, bed, 0], [1.14, 0.08, 2.5], PLANKS);
	for (const side of [-1, 1]) {
		b.box([side * 0.57, bed + 0.17, -0.15], [0.05, 0.3, 2.1], PLANKS);
		b.bar([side * 0.48, bed, 1.1], [side * 0.42, 0.95, 3.2], 0.045, 4, OAK);
		b.bar([side * 0.42, 0.95, 3.2], [side * 0.42, 1.36, 3.15], 0.03, 3, CORD);
	}
	b.box([0, 1.36, 3.15], [1, 0.12, 0.14], OAK_DARK);
	vault(b, 0.64, bed + 0.3, 1.05, -1.25, 0.7);
	putCarter(b, bed);
	return b.build();
}

/** What hangs and stands at a market on its day. `size`: metres of its plot. */
export function marketDayModel(size: number): ModelMesh {
	const b = new ModelBuilder(false);
	const k = size / 12;
	const edge = 5.5 * k;
	const top = 4.9;
	const middle = 4.3;
	const pole = (x: number, z: number): void => {
		b.bar([x, -0.5, z], [x, top, z], 0.08, 6, OAK);
		b.round([x, top, z], 0.16, 0.12, 0.05, 6, IRON);
		// A long cloth from the top, a little blown aside.
		const out = Math.sign(x) * 0.22;
		for (const turned of [1, -1]) {
			face(
				b,
				[
					[x, top - 0.15, z + 0.1],
					[x, top - 0.15, z + 0.75],
					[x + out, top - 2, z + 0.7],
					[x + out, top - 2, z + 0.12],
				],
				[turned, 0, 0],
				TILT,
				[
					[0, 0],
					[0.65, 0],
					[0.65, 1.9],
					[0, 1.9],
				],
			);
		}
	};
	const line = (x: number, z: number): void => {
		const parts = 9;
		const at = (i: number): [number, number, number] => {
			const share = i / parts;
			const sag = 0.55 * 4 * share * (1 - share);
			const y = top - 0.1 + (middle - top + 0.1) * share - sag;
			return [x * (1 - share), y, z * (1 - share)];
		};
		const long = Math.hypot(x, z);
		const [ax, az] = [(-x / long) * 0.2, (-z / long) * 0.2];
		for (let i = 0; i < parts; i++) {
			b.bar(at(i), at(i + 1), 0.02, 3, CORD);
			if (i === 0) continue;
			const [px, py, pz] = at(i);
			const cloth = i % 2 === 0 ? LINEN : TILT;
			for (const turned of [1, -1]) {
				face(
					b,
					[
						[px - ax, py, pz - az],
						[px + ax, py, pz + az],
						[px, py - 0.55, pz],
					],
					[-az * turned, 0, ax * turned],
					cloth,
					[
						[0, 0],
						[0.4, 0],
						[0.2, 0.55],
					],
				);
			}
		}
	};
	for (const x of [-edge, edge]) {
		for (const z of [-edge, edge * 0.86]) {
			pole(x, z);
			line(x, z);
		}
	}
	// One more stall where the market is empty on other days.
	b.at(0.1 * k, 0, 3.1 * k, 0, () => putStall(b));
	return b.build();
}
