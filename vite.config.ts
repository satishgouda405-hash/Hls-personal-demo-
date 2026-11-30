import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "./",
  server: { host: "127.0.0.1", allowedHosts: [".e2b.app", "localhost"] },
  build: { sourcemap: false, target: "es2022" },
});
