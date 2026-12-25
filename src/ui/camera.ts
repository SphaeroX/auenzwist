import { START_ZOOM as WORLD_ZOOM } from "../world/camera-rig";

/** Zoom steps from the first view of the world to the start of a match. */
const START_ZOOM = -0.15;
/** Edge length of the castle that suits this zoom. */
const SMALL_CASTLE = 4;
const PER_TILE = -0.03;

/** A little back from the castle, so that wood and river come into view. */
export function startZoom(castleSize: number): number {
	return START_ZOOM + PER_TILE * Math.max(0, castleSize - SMALL_CASTLE);
}

/** Time of the ride to a fallen castle. */
export const END_RIDE_MS = 1800;
/** Tiles from the middle of the picture to the fallen castle, beside the end page. */
export const BESIDE_END = 7.5;

/** Nearest zoom that shows the whole castle and the square before its gate. */
export function castleZoom(castleSize: number): number {
	return WORLD_ZOOM + startZoom(castleSize);
}
