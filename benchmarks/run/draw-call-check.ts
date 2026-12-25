/** Compares what an engine drew with the table: research document, section 6.7, rule 4. */

import type { DrawCallCounts } from "../shared/adapter";
import { expectedDrawCalls, expectedTriangles } from "../shared/expectations";
import type { BenchmarkParams } from "../shared/params";

/** Reasons why the run does not count. `visibleBuildings` only matters for single ones. */
export function checkDrawCalls(
	params: BenchmarkParams,
	calls: DrawCallCounts,
	visibleBuildings?: number,
): string[] {
	// Test pictures. An unlit material lets three leave out the shadow pass.
	if (params.mask !== null) return [];
	const expected = expectedDrawCalls(params, visibleBuildings);
	const triangles = expectedTriangles(params, visibleBuildings).total;
	// The output pass draws one triangle over the whole image.
	const output = calls.output ?? 0;
	const errors: string[] = [];
	const expectCount = (name: string, wanted: number, found: number | null) => {
		if (found !== null && found !== wanted) {
			errors.push(`Wrong count (${name}): ${found}, not ${wanted}`);
		}
	};
	expectCount("main", expected.main, calls.main);
	expectCount("shadow", expected.shadow, calls.shadow);
	expectCount("total", expected.total + output, calls.total);
	expectCount("triangles", triangles + output, calls.triangles);
	return errors;
}
