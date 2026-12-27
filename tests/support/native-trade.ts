/** A match with chains, market and rafts. Printed by `tests/sim/trade_recording.rs`. */
import { printedBy, type Recording } from "./native-match";

export function recordTradeNatively(): Recording {
	return JSON.parse(printedBy("trade_recording", "print_match", "match"));
}
