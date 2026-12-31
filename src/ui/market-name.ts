import { t } from "../i18n";
import { MARKETS } from "../sim/protocol";

/** `at` is a place in `MARKETS`. */
export const marketName = (at: number): string =>
	t(`map.market.${MARKETS[at] ?? "bridge"}`);
