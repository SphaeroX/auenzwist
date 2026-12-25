/** URL parameters of the measurement page: research document, section 6.3. */

export const ENGINES = ["three", "babylon"] as const;
export const GRAPHICS_PATHS = ["webgpu", "webgl2"] as const;
export const FIGURE_COUNTS = [200, 800, 2000] as const;
export const SCENE_MODES = ["full", "empty"] as const;
export const BUILDING_MODES = ["instanced", "single"] as const;
export const SHADOW_SIZES = [0, 1024, 2048] as const;
export const CASTER_MODES = ["near", "near-mid"] as const;
export const OUTPUT_MODES = ["srgb", "linear"] as const;
export const MSAA_SAMPLES = [1, 4] as const;
export const MASK_MODES = ["figures", "shadow"] as const;

export type EngineName = (typeof ENGINES)[number];
export type GraphicsPath = (typeof GRAPHICS_PATHS)[number];
export type CasterMode = (typeof CASTER_MODES)[number];
export type OutputMode = (typeof OUTPUT_MODES)[number];
export type MaskMode = (typeof MASK_MODES)[number];

export interface BenchmarkParams {
	engine: EngineName;
	path: GraphicsPath;
	/** Number of figures. */
	n: (typeof FIGURE_COUNTS)[number];
	/** `empty` only clears the image: no meshes and no shadow pass. */
	scene: (typeof SCENE_MODES)[number];
	buildings: (typeof BUILDING_MODES)[number];
	/** Edge length of the shadow map in texels, 0 turns shadows off. */
	shadow: (typeof SHADOW_SIZES)[number];
	/** Figure levels that cast shadows. Buildings always do. */
	casters: CasterMode;
	output: OutputMode;
	msaa: (typeof MSAA_SAMPLES)[number];
	mask: MaskMode | null;
	/** Drawing buffer size in device pixels. */
	w: number;
	h: number;
	/** GPU probe on. */
	timer: boolean;
	/** Warm-up and minimum measuring time in seconds. */
	warm: number;
	dur: number;
	/** Fixed frame number for still images. */
	freeze: number | null;
	/** Expected part of the GPU name. */
	gpu: string | null;
	run: string | null;
}

const KNOWN: readonly (keyof BenchmarkParams)[] = [
	"engine",
	"path",
	"n",
	"scene",
	"buildings",
	"shadow",
	"casters",
	"output",
	"msaa",
	"mask",
	"w",
	"h",
	"timer",
	"warm",
	"dur",
	"freeze",
	"gpu",
	"run",
];

function fail(name: string, reason: string): never {
	throw new Error(`Parameter "${name}": ${reason}`);
}

/** Parses a query string. Unknown names, duplicates and invalid values throw. */
export function parseParams(query: string): BenchmarkParams {
	const search = new URLSearchParams(query);
	const seen = new Set<string>();
	for (const name of search.keys()) {
		if (!(KNOWN as readonly string[]).includes(name)) {
			fail(name, "unknown name");
		}
		if (seen.has(name)) fail(name, "given more than once");
		seen.add(name);
	}

	const choice = <T extends string | number>(
		name: keyof BenchmarkParams,
		allowed: readonly T[],
		fallback?: T,
	): T => {
		const text = search.get(name);
		if (text === null) return fallback ?? fail(name, "missing");
		const match = allowed.find((value) => String(value) === text);
		return match ?? fail(name, `"${text}" is not one of ${allowed.join(", ")}`);
	};
	const integer = (name: keyof BenchmarkParams, text: string, min: number) => {
		const value = Number(text);
		if (!/^\d+$/.test(text) || !Number.isSafeInteger(value) || value < min) {
			fail(name, `"${text}" is not an integer of at least ${min}`);
		}
		return value;
	};
	const seconds = (name: keyof BenchmarkParams, fallback: number) => {
		const text = search.get(name);
		if (text === null) return fallback;
		if (!/^\d+(\.\d+)?$/.test(text)) fail(name, `"${text}" is not a duration`);
		return Number(text);
	};
	/** Empty text means "not set" for the parameters without a default. */
	const optional = (name: keyof BenchmarkParams) => search.get(name) || null;

	const freeze = optional("freeze");
	const params: BenchmarkParams = {
		engine: choice("engine", ENGINES),
		path: choice("path", GRAPHICS_PATHS),
		n: choice("n", FIGURE_COUNTS, 800),
		scene: choice("scene", SCENE_MODES, "full"),
		buildings: choice("buildings", BUILDING_MODES, "instanced"),
		shadow: choice("shadow", SHADOW_SIZES, 2048),
		casters: choice("casters", CASTER_MODES, "near-mid"),
		output: choice("output", OUTPUT_MODES, "srgb"),
		msaa: choice("msaa", MSAA_SAMPLES, 1),
		mask: optional("mask") === null ? null : choice("mask", MASK_MODES),
		w: integer("w", search.get("w") ?? "1600", 1),
		h: integer("h", search.get("h") ?? "900", 1),
		timer: choice("timer", [0, 1], 0) === 1,
		warm: seconds("warm", 5),
		dur: seconds("dur", 12),
		freeze: freeze === null ? null : integer("freeze", freeze, 0),
		gpu: optional("gpu"),
		run: optional("run"),
	};
	if (params.dur === 0) fail("dur", "must be greater than 0");
	if (params.output === "linear" && params.engine !== "three") {
		fail("output", "linear output is only available for three");
	}
	return params;
}
