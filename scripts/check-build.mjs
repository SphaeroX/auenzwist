// Checks the finished build: size of the download and licences of what is inside.
// The whole folder counts, so the first download can only be smaller.
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const MEGABYTE = 1_000_000;
const LIMIT = 25 * MEGABYTE;
const LICENSES = [
	"Alegreya-OFL.txt",
	"AlegreyaSans-OFL.txt",
	"BabylonJS-LICENSE.txt",
	"BabylonJS-NOTICE.txt",
];

const folder = process.argv[2] ?? "dist";
const inMegabytes = (bytes) => `${(bytes / MEGABYTE).toFixed(1)} MB`;

if (!existsSync(join(folder, "index.html"))) {
	console.error(`No finished build in ${folder}. Run npm run build first.`);
	process.exit(1);
}

const files = readdirSync(folder, { recursive: true, withFileTypes: true })
	.filter((entry) => entry.isFile())
	.map((entry) => {
		const path = join(entry.parentPath, entry.name);
		return { name: relative(folder, path), size: statSync(path).size };
	})
	.sort((a, b) => b.size - a.size);
const total = files.reduce((sum, { size }) => sum + size, 0);
const problems = [];

if (total >= LIMIT) {
	problems.push(
		`too large: ${inMegabytes(total)}, must stay below ${inMegabytes(LIMIT)}. Largest files:`,
		...files
			.slice(0, 5)
			.map(({ name, size }) => `  ${name}: ${inMegabytes(size)}`),
	);
}
for (const name of LICENSES) {
	const path = join(folder, "licenses", name);
	if (!existsSync(path) || statSync(path).size === 0) {
		problems.push(`licence missing: licenses/${name}`);
	}
}

if (problems.length > 0) {
	console.error(problems.join("\n"));
	process.exit(1);
}
console.log(
	`${folder}: ${inMegabytes(total)} in ${files.length} files, limit ${inMegabytes(LIMIT)}, licences complete.`,
);
