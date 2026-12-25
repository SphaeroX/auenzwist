/** Measuring server: serves the built page and takes one report per run. Local only. */

import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { extname } from "node:path";
import { checkReport, type PageReport } from "./report";

const HOST = "127.0.0.1";
const MAX_BODY_BYTES = 16 * 2 ** 20;

const TYPES: Record<string, string> = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".json": "application/json",
	".wasm": "application/wasm",
};

const HEADERS = {
	// Cross-origin isolation gives performance.now() a resolution of 5 microseconds.
	"Cross-Origin-Opener-Policy": "same-origin",
	"Cross-Origin-Embedder-Policy": "require-corp",
	"Cross-Origin-Resource-Policy": "same-origin",
	// Engines may compile code and use workers, but load nothing from other hosts.
	"Content-Security-Policy":
		"default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:",
	"X-Content-Type-Options": "nosniff",
	"Cache-Control": "no-cache",
};

export interface BenchmarkServer {
	/** Origin without a trailing slash. */
	readonly url: string;
	/** Resolves with the checked report. A new call gives up waiting for the last one. */
	expectReport(run: string, timeoutMs: number): Promise<PageReport>;
	close(): Promise<void>;
}

class HttpError extends Error {
	constructor(
		readonly status: number,
		message: string,
	) {
		super(message);
	}
}

async function readBody(request: IncomingMessage): Promise<string> {
	const chunks: Buffer[] = [];
	let size = 0;
	for await (const chunk of request as AsyncIterable<Buffer>) {
		size += chunk.length;
		if (size > MAX_BODY_BYTES) throw new HttpError(413, "Report too large");
		chunks.push(chunk);
	}
	return Buffer.concat(chunks).toString("utf8");
}

/** `files` maps URL paths to contents. Nothing else can be read. */
export async function startServer(
	files: ReadonlyMap<string, Buffer>,
): Promise<BenchmarkServer> {
	let expected: {
		run: string;
		resolve(report: PageReport): void;
		/** Gives up waiting. */
		cancel(reason: string): void;
	} | null = null;
	let origin = "";

	async function takeReport(request: IncomingMessage): Promise<void> {
		if (request.headers.origin !== origin) {
			throw new HttpError(403, "Foreign origin");
		}
		if (!/^application\/json\b/.test(request.headers["content-type"] ?? "")) {
			throw new HttpError(415, "Not JSON");
		}
		const body = await readBody(request);
		if (!expected) throw new HttpError(409, "No report expected");
		let report: PageReport;
		try {
			report = checkReport(JSON.parse(body), expected.run);
		} catch (error) {
			throw new HttpError(400, String(error));
		}
		const { resolve } = expected;
		expected = null;
		resolve(report);
	}

	const server = createServer(async (request, response) => {
		const send = (
			status: number,
			body: string | Buffer,
			type = "text/plain",
		) => {
			response.writeHead(status, { ...HEADERS, "Content-Type": type });
			response.end(request.method === "HEAD" ? undefined : body);
		};
		try {
			if (`http://${request.headers.host}` !== origin) {
				throw new HttpError(403, "Foreign host");
			}
			const path = new URL(request.url ?? "/", origin).pathname;
			if (request.method === "POST" && path === "/results") {
				await takeReport(request);
				send(204, "");
				return;
			}
			if (request.method !== "GET" && request.method !== "HEAD") {
				throw new HttpError(405, "Method not allowed");
			}
			const file = files.get(path);
			if (!file) throw new HttpError(404, "Not found");
			send(200, file, TYPES[extname(path)] ?? "application/octet-stream");
		} catch (error) {
			const status = error instanceof HttpError ? error.status : 500;
			// The rest of an oversized body is not worth reading.
			if (status === 413) response.setHeader("Connection", "close");
			send(status, String(error));
		}
	});

	await new Promise<void>((resolve, reject) => {
		server.once("error", reject);
		server.listen(0, HOST, resolve);
	});
	origin = `http://${HOST}:${(server.address() as AddressInfo).port}`;

	return {
		url: origin,
		expectReport(run, timeoutMs) {
			expected?.cancel("Replaced by another run");
			return new Promise((resolve, reject) => {
				const cancel = (reason: string) => {
					clearTimeout(timeout);
					expected = null;
					reject(new Error(`${run}: ${reason}`));
				};
				const timeout = setTimeout(
					() => cancel(`No report within ${timeoutMs} ms`),
					timeoutMs,
				);
				expected = {
					run,
					cancel,
					resolve(report) {
						clearTimeout(timeout);
						resolve(report);
					},
				};
			});
		},
		close() {
			expected?.cancel("The server was closed");
			return new Promise((resolve) => {
				server.close(() => resolve());
				server.closeAllConnections();
			});
		},
	};
}
