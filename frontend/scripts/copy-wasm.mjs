import { mkdir, copyFile, access } from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";
import url from "node:url";

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const publicDir = path.join(projectRoot, "public");

const srcDir = path.join(
	projectRoot,
	"node_modules",
	"@zama-fhe",
	"relayer-sdk",
	"dist"
);

const files = ["tfhe_bg.wasm", "kms_lib_bg.wasm"];

async function ensureDir(p) {
	try {
		await access(p, constants.F_OK);
	} catch {
		await mkdir(p, { recursive: true });
	}
}

async function main() {
	try {
		await ensureDir(publicDir);
		for (const file of files) {
			const from = path.join(srcDir, file);
			const to = path.join(publicDir, file);
			await copyFile(from, to);
			console.log(`Copied ${file} -> ${path.relative(projectRoot, to)}`);
		}
	} catch (err) {
		console.warn(
			"[copy-wasm] Skipped copying WASM files. Ensure @zama-fhe/relayer-sdk is installed.",
			err?.message || err
		);
		process.exit(0);
	}
}

main();


