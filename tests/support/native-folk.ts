/** A match with dairy, well and green. Printed by `tests/sim/folk_recording.rs`. */
import { printedBy, type Recording } from "./native-match";

export function recordFolkNatively(): Recording {
	return JSON.parse(printedBy("folk_recording", "print_match", "match"));
}
