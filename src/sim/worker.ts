import { loadEngine } from "./engine";
import wasmUrl from "./generated/sim.wasm?url";
import { SimHost } from "./host";
import type { FromWorker, ToWorker } from "./protocol";

const WAKE_MS = 25;

/** The part of the worker scope used here; the DOM types describe the window. */
const scope = globalThis as unknown as {
	postMessage(message: FromWorker, transfer: Transferable[]): void;
	onmessage: ((event: MessageEvent<ToWorker>) => void) | null;
};

/** Large lists are handed over instead of copied. */
function lists(message: FromWorker): Int32Array[] {
	switch (message.type) {
		case "started":
			return [
				message.map,
				message.definitions,
				...(message.places ? [message.places] : []),
				...(message.research ? [message.research] : []),
			];
		case "previewed":
			return [message.map, message.places];
		case "snapshot":
			return [
				message.data,
				...(message.ways ? [message.ways] : []),
				...(message.walls ? [message.walls] : []),
				...(message.siege ? [message.siege] : []),
				...(message.folk ? [message.folk] : []),
				...(message.trade ? [message.trade] : []),
				...(message.war ? [message.war] : []),
				...(message.letter ? [message.letter] : []),
				...(message.rights ? [message.rights] : []),
				...(message.research ? [message.research] : []),
				...(message.tradeRights ? [message.tradeRights] : []),
				...(message.fieldCraft ? [message.fieldCraft] : []),
				...(message.strongholds ? [message.strongholds] : []),
				...(message.commerce ? [message.commerce] : []),
				...(message.campaign ? [message.campaign] : []),
				...(message.bastions ? [message.bastions] : []),
				...(message.wayField ? [message.wayField] : []),
				...(message.townPlan ? [message.townPlan] : []),
			];
		case "planned":
		case "saved":
			return [message.data];
		default:
			return [];
	}
}

function send(message: FromWorker): void {
	const transfer = lists(message).map((list) => list.buffer as ArrayBuffer);
	scope.postMessage(message, transfer);
}

const host = fetch(wasmUrl)
	.then((response) => {
		if (!response.ok) throw new Error(`sim.wasm: ${response.status}`);
		return response.arrayBuffer();
	})
	.then(loadEngine)
	.then((engine) => {
		const ready = new SimHost(engine, send, engine);
		setInterval(() => ready.wake(performance.now()), WAKE_MS);
		return ready;
	});

host.catch((error: unknown) =>
	send({ type: "failed", message: String(error), isMissing: true }),
);

scope.onmessage = ({ data }) => {
	void host.then(
		(ready) => ready.receive(data),
		() => undefined,
	);
};
