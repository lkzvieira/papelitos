import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import { viteSingleFile } from "vite-plugin-singlefile"

// `vite build --mode demo` produces a single self-contained HTML (used for the demo preview).
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [react(), ...(mode === "demo" ? [viteSingleFile()] : [])],
  server: { fs: { allow: [".."] } },
  build: { outDir: mode === "demo" ? "dist-demo" : "dist" },
}))
