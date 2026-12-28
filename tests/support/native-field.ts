/** Saves from `tests/sim/war_field.rs`, and a page whose next match goes on from one of them. */
import type { Page } from "@playwright/test";
import { printedBy } from "./native-match";

export interface Fields {
	/** Barracks, smithy, grain field, goods and people. */
	camp: number[];
	/** 400 men against 400, close to the castle of the player. */
	field: number[];
}

export function fieldsNatively(): Fields {
	return JSON.parse(printedBy("war_field", "print_saves", "saves"));
}

/** The worker of the match gets the save instead of the order to begin a new one. */
export async function goOnFrom(page: Page, save: number[]): Promise<void> {
	await page.addInitScript((numbers) => {
		const { postMessage } = Worker.prototype;
		Worker.prototype.postMessage = function (
			this: Worker,
			message: { type?: string; tempo?: number },
			...rest: unknown[]
		) {
			const sent =
				message?.type === "start"
					? { type: "load", data: Int32Array.from(numbers) }
					: message;
			return Reflect.apply(postMessage, this, [sent, ...rest]);
		} as typeof postMessage;
	}, save);
}
