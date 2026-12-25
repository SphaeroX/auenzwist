/** Serves the finished build the way GitHub Pages does: in a subfolder, 404 for the rest. */
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { extname, join, normalize } from "node:path";

const TYPES: Record<string, string> = {
	".css": "text/css",
	".html": "text/html; charset=utf-8",
	".jpg": "image/jpeg",
	".js": "text/javascript",
	".svg": "image/svg+xml",
	".txt": "text/plain; charset=utf-8",
	".wasm": "application/wasm",
	".woff": "font/woff",
	".woff2": "font/woff2",
};

export interface PagesServer {
	/** Address of the subfolder, with a slash at the end. */
	url: string;
	/** Addresses asked for that do not exist. */
	missing: string[];
	/** Bytes of all files sent, uncompressed. */
	sent(): number;
	close(): Promise<void>;
}

export async function servePages(
	build: string,
	subfolder: string,
	port: number,
): Promise<PagesServer> {
	const missing: string[] = [];
	let bytes = 0;
	const server: Server = createServer((request, response) => {
		const { pathname } = new URL(request.url ?? "/", "http://localhost");
		const inside = pathname.startsWith(`/${subfolder}/`);
		const name = decodeURIComponent(pathname.slice(subfolder.length + 2));
		const path = join(build, normalize(`/${name || "index.html"}`));
		if (!inside || !existsSync(path) || !statSync(path).isFile()) {
			missing.push(pathname);
			response.writeHead(404).end();
			return;
		}
		const body = readFileSync(path);
		bytes += body.length;
		response
			.writeHead(200, {
				"content-type": TYPES[extname(path)] ?? "application/octet-stream",
			})
			.end(body);
	});
	await new Promise<void>((resolve, reject) => {
		server.once("error", reject);
		server.listen(port, "127.0.0.1", resolve);
	});
	return {
		url: `http://127.0.0.1:${port}/${subfolder}/`,
		missing,
		sent: () => bytes,
		close: () =>
			new Promise((resolve) => {
				server.close(() => resolve());
				server.closeAllConnections();
			}),
	};
}
