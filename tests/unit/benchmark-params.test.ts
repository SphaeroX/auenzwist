import { describe, expect, it } from "vitest";
import { parseParams } from "../../benchmarks/shared/params";

const base = "?engine=three&path=webgpu";

describe("benchmark URL parameters", () => {
	it("fills in the documented defaults", () => {
		expect(parseParams(base)).toEqual({
			engine: "three",
			path: "webgpu",
			n: 800,
			scene: "full",
			buildings: "instanced",
			shadow: 2048,
			casters: "near-mid",
			output: "srgb",
			msaa: 1,
			mask: null,
			w: 1600,
			h: 900,
			timer: false,
			warm: 5,
			dur: 12,
			freeze: null,
			gpu: null,
			run: null,
		});
	});

	it("reads every parameter", () => {
		expect(
			parseParams(
				"?engine=babylon&path=webgl2&n=2000&scene=empty&buildings=single&shadow=1024&casters=near&output=srgb&msaa=4&mask=shadow&w=1200&h=540&timer=1&warm=0.5&dur=30&freeze=6&gpu=Adreno%20650&run=H-1",
			),
		).toEqual({
			engine: "babylon",
			path: "webgl2",
			n: 2000,
			scene: "empty",
			buildings: "single",
			shadow: 1024,
			casters: "near",
			output: "srgb",
			msaa: 4,
			mask: "shadow",
			w: 1200,
			h: 540,
			timer: true,
			warm: 0.5,
			dur: 30,
			freeze: 6,
			gpu: "Adreno 650",
			run: "H-1",
		});
	});

	it("accepts linear output for three.js", () => {
		expect(parseParams(`${base}&output=linear`).output).toBe("linear");
	});

	it("treats empty optional values as unset", () => {
		const params = parseParams(`${base}&mask=&freeze=&gpu=&run=`);
		expect(params).toMatchObject({
			mask: null,
			freeze: null,
			gpu: null,
			run: null,
		});
	});

	it.each([
		["", "engine"],
		["?engine=three", "path"],
		["?engine=unity&path=webgpu", "engine"],
		["?engine=three&path=webgl", "path"],
		[`${base}&n=801`, "n"],
		[`${base}&n=`, "n"],
		[`${base}&N=800`, "N"],
		[`${base}&foo=1`, "foo"],
		[`${base}&n=200&n=800`, "n"],
		[`${base}&shadow=512`, "shadow"],
		[`${base}&msaa=2`, "msaa"],
		[`${base}&timer=true`, "timer"],
		[`${base}&w=0`, "w"],
		[`${base}&h=1.5`, "h"],
		[`${base}&w=1e3`, "w"],
		[`${base}&dur=-1`, "dur"],
		[`${base}&dur=0`, "dur"],
		[`${base}&warm=NaN`, "warm"],
		[`${base}&freeze=-1`, "freeze"],
		[`${base}&freeze=6.5`, "freeze"],
		["?engine=babylon&path=webgpu&output=linear", "output"],
	])("rejects %j and names the parameter", (query, name) => {
		expect(() => parseParams(query)).toThrow(`"${name}"`);
	});
});
