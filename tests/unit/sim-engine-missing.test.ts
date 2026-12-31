/** A missing simulation is told apart from one that breaks off, which would blame the save. */
import { expect, it } from "vitest";
import {
	createSimClient,
	EngineMissing,
	type WorkerLike,
} from "../../src/sim/client";
import type { FromWorker } from "../../src/sim/protocol";

function begun() {
	const worker: WorkerLike = {
		onmessage: null,
		onerror: null,
		postMessage: () => {},
		terminate: () => {},
	};
	const client = createSimClient(worker);
	const tell = (data: FromWorker) =>
		worker.onmessage?.({ data } as MessageEvent<FromWorker>);
	return { worker, client, tell };
}

it("tells a missing simulation from one that breaks off", async () => {
	const missing = begun();
	const first = missing.client.prove(Int32Array.of(1));
	missing.tell({ type: "failed", message: "404", isMissing: true });
	await expect(first).rejects.toBeInstanceOf(EngineMissing);

	const unread = begun();
	const second = unread.client.load(Int32Array.of(1));
	unread.worker.onerror?.({ message: "gone" } as ErrorEvent);
	await expect(second).rejects.toBeInstanceOf(EngineMissing);

	const broken = begun();
	const third = broken.client.prove(Int32Array.of(1));
	broken.tell({ type: "failed", message: "unreachable" });
	const error = await third.catch((reason) => reason);
	expect(error).toBeInstanceOf(Error);
	expect(error).not.toBeInstanceOf(EngineMissing);
});
