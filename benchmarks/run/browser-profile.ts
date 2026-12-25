/** Throwaway browser profile that is deleted in every case, also after Ctrl+C. */

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

interface Closable {
	close(): Promise<void>;
}

export interface ProfileOptions<Browser extends Closable> {
	/** Closes the browser. The returned promise then rejects with the reason of the signal. */
	signal: AbortSignal;
	launch(profile: string): Promise<Browser>;
	use(browser: Browser, profile: string): Promise<void>;
}

export async function withProfile<Browser extends Closable>({
	signal,
	launch,
	use,
}: ProfileOptions<Browser>): Promise<void> {
	const profile = await mkdtemp(join(tmpdir(), "auenzwist-bench-"));
	let browser: Browser | null = null;
	const close = async () => {
		await browser?.close().catch(() => {});
	};
	signal.addEventListener("abort", close);
	try {
		browser = await launch(profile);
		signal.throwIfAborted();
		await use(browser, profile);
	} catch (error) {
		// Closing the browser causes errors of its own.
		signal.throwIfAborted();
		throw error;
	} finally {
		signal.removeEventListener("abort", close);
		await close();
		// Chrome releases its files a moment after the window is gone.
		await rm(profile, {
			recursive: true,
			force: true,
			maxRetries: 10,
			retryDelay: 300,
		}).catch((error) => console.warn(`Profile not deleted: ${error.message}`));
	}
}
