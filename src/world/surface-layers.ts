/** Layers of the texture array that all models share. */

export const LAYERS = [
	"plain",
	"rubble",
	"plaster",
	"oak",
	"planks",
	"shingle",
	"tile",
	"thatch",
	"cloth",
	"mail",
	"earth",
	"cobble",
	"water",
	"leaves",
	"needles",
] as const;
export type Layer = (typeof LAYERS)[number];

/** Edge length in metres that one repetition covers. */
export const LAYER_METERS: Record<Layer, number> = {
	plain: 4,
	rubble: 3,
	plaster: 3,
	oak: 1.2,
	planks: 1.6,
	shingle: 3,
	tile: 2.6,
	thatch: 2.4,
	cloth: 0.5,
	mail: 0.16,
	earth: 5,
	cobble: 3,
	water: 1,
	leaves: 1.7,
	needles: 1.6,
};

export function layerIndex(layer: Layer): number {
	return LAYERS.indexOf(layer);
}
