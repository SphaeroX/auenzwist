import { t } from "../i18n";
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

/** Day and time of the clock at the player's place. */
export function dayOf(at: number, now: number): { day: string; time: string } {
	const date = new Date(at);
	const today = new Date(now);
	const isToday = date.toDateString() === today.toDateString();
	const isThisYear = date.getFullYear() === today.getFullYear();
	return {
		day: isToday
			? t("saves.today")
			: date.toLocaleDateString("de", {
					day: "numeric",
					month: "long",
					...(!isThisYear && { year: "numeric" }),
				}),
		time: date.toLocaleTimeString("de", {
			hour: "2-digit",
			minute: "2-digit",
		}),
	};
}
