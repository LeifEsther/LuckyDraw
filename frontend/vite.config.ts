import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Get base path from environment variable, default to empty string for local development
// Required for COOP/COEP headers to support SharedArrayBuffer
const base = process.env.VITE_BASE_PATH || "";

export default defineConfig({
	base: base,
	plugins: [react()],
	server: {
		port: 5173,
		host: true,
		headers: {
			"Cross-Origin-Opener-Policy": "same-origin",
			"Cross-Origin-Embedder-Policy": "require-corp"
		}
	}
});


