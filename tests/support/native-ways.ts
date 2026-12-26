/** A match in which ways are laid and torn down. Printed by `tests/sim/ways_recording.rs`. */
import { printedBy, type Recording } from "./native-match";

export function recordWaysNatively(): Recording {
	return JSON.parse(printedBy("ways_recording", "print_match", "match"));
}
