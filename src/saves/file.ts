/** The file of a match: the words of the simulation, lowest byte first, and nothing else. */
import type { House } from "../sim/protocol";
import { formatTicks } from "../ui/format";

const EXTENSION = ".auenzwist";
/** A long match takes some hundred kilobytes; nothing larger is even read. */
export const MAX_FILE_BYTES = 1024 * 1024;
const WORD_BYTES = 4;
/** The browser needs the address until it has begun to save. */
const RELEASE_MS = 60_000;

export function toBytes(words: Int32Array): Uint8Array<ArrayBuffer> {
	const bytes = new Uint8Array(words.length * WORD_BYTES);
	const view = new DataView(bytes.buffer);
	words.forEach((word, i) => {
		view.setInt32(i * WORD_BYTES, word, true);
	});
	return bytes;
}

/** `null` for a file that cannot be a save by its size, or that cannot be read. */
export async function readFile(
	file: Pick<Blob, "size" | "arrayBuffer">,
): Promise<Int32Array | null> {
	const { size } = file;
	if (size === 0 || size > MAX_FILE_BYTES || size % WORD_BYTES !== 0) {
		return null;
	}
	try {
		const view = new DataView(await file.arrayBuffer());
		return Int32Array.from({ length: size / WORD_BYTES }, (_, i) =>
			view.getInt32(i * WORD_BYTES, true),
		);
	} catch {
		// Moved or deleted since it was chosen.
		return null;
	}
}

export function fileName(own: House, tick: number): string {
	return `auenzwist-${own}-${formatTicks(tick).replace(":", "-")}${EXTENSION}`;
}

export function download(name: string, words: Int32Array): void {
	const url = URL.createObjectURL(new Blob([toBytes(words)]));
	const link = document.createElement("a");
	link.href = url;
	link.download = name;
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), RELEASE_MS);
}

/** Has to be called by a click or a key. `null` if nothing was chosen. */
export function pickFile(): Promise<File | null> {
	return new Promise((resolve) => {
		const input = document.createElement("input");
		input.type = "file";
		input.accept = EXTENSION;
		input.hidden = true;
		const finish = () => {
			input.remove();
			resolve(input.files?.[0] ?? null);
		};
		input.addEventListener("change", finish);
		input.addEventListener("cancel", finish);
		document.body.append(input);
		input.click();
	});
}
