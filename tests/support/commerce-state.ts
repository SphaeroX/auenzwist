/** Toll, carts, hired men and market day for tests of interface and world. Numbers as in the simulation. */
import {
	type CartRoute,
	type Commerce,
	WARES,
	type Ware,
} from "../../src/sim/protocol";
import { goods } from "./state";

interface CommercePart {
	toll?: Partial<Commerce["toll"]>;
	/** Barracks and steps left. */
	rests?: [id: number, ticks: number][];
	/** Squads and hired men. */
	men?: [id: number, men: number][];
	routes?: [market: number, route: CartRoute][];
	day?: Partial<Commerce["day"]>;
	sale?: Partial<Record<Ware, number>>;
	wagons?: Commerce["wagons"];
}

export const commerce = (part: CommercePart = {}): Commerce => ({
	toll: { landing: null, stop: null, coins: 8, ...part.toll },
	hire: {
		price: goods({ coins: 120 }),
		restTicks: 400,
		rests: new Map(part.rests),
		men: new Map(part.men),
	},
	carts: {
		journeyTicks: 600,
		pauseTicks: 1200,
		routes: new Map(part.routes),
	},
	day: {
		price: goods({ coins: 40, food: 20 }),
		ticks: 600,
		ticksLeft: 0,
		rest: 0,
		answer: "ok",
		foeTicksLeft: 0,
		...part.day,
	},
	sale: {
		...(Object.fromEntries(WARES.map((ware) => [ware, 5])) as Commerce["sale"]),
		...part.sale,
	},
	wagons: part.wagons ?? [],
});
