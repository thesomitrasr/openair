import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import wasm from "vite-plugin-wasm";

const src = path.resolve(__dirname, "src");

export default defineConfig({
	plugins: [react(), tailwindcss(), wasm()],
	resolve: {
		alias: {
			"next/link": `${src}/shims/next-link.tsx`,
			"next/navigation": `${src}/shims/next-navigation.ts`,
			"next/image": `${src}/shims/next-image.tsx`,
			"@": src,
		},
	},
	define: { "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV ?? "production") },
	worker: { format: "es", plugins: () => [wasm()] },
	optimizeDeps: { exclude: ["opencut-wasm"] },
	// soundtouchjs is LGPL: it stays in a file of its own, so anyone can swap it.
	build: { target: "esnext", chunkSizeWarningLimit: 4000, rollupOptions: { output: { manualChunks: { soundtouch: ["soundtouchjs"] } } } },
});
