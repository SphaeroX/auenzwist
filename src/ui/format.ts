import { TICKS_PER_SECOND } from "../sim/protocol";

/** Thousands with a narrow fixed space, as agreed in `docs/design/screens/SCREENS.md`. */
export function formatNumber(value: number): string {
	return String(value).replace(/\B(?=(\d{3})+$)/g, "\u202f");
}

export function formatSeconds(seconds: number): string {
	const whole = Math.max(0, Math.ceil(seconds));
	return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function formatTicks(ticks: number): string {
	return formatSeconds(Math.floor(ticks / TICKS_PER_SECOND));
}
