/** The camp that a squad pitches. Rules: `crates/sim/src/camp.rs`. */
import {
	type Campaign,
	type Command,
	type Goods,
	HUMAN,
	type Tile,
	tileOperand,
} from "../sim/protocol";
import { type SquadAround, SquadWork } from "./squad-work";

interface CampAround extends SquadAround {
	state(): Campaign | undefined;
}

export class CampWork extends SquadWork {
	constructor(private readonly camps: CampAround) {
		super(camps);
	}

	/** Of the own side, also while it is pitched. */
	get state(): Campaign["camp"] {
		return this.camps.state()?.camp ?? null;
	}

	get cost(): Goods | null {
		return this.camps.state()?.definition.cost ?? null;
	}

	protected get isTaken(): boolean {
		return this.state !== null;
	}

	protected order(a: number, at: Tile): Command {
		return { kind: "buildCamp", a, b: tileOperand(at) };
	}

	protected draw(at: Tile | null, allowed: boolean): void {
		this.around.world.setPreview(
			at && { building: "camp", ...at, rotation: 0, allowed },
		);
	}
}

/** Whether a squad that flees is safe here: `is_in_camp` in `camp.rs`. */
export function isInCamp(
	campaign: Campaign | undefined,
	camp: { owner: number; x: number; y: number } | undefined,
	{ x, y }: Tile,
): boolean {
	if (!campaign?.camp?.isShelter || camp?.owner !== HUMAN) return false;
	const half = campaign.definition.size / 2;
	return Math.hypot(x - camp.x - half, y - camp.y - half) <= REFUGE_TILES;
}
/** `CAMP_REFUGE` in `camp.rs`. */
const REFUGE_TILES = 6;
