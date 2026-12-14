import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

/**
 * Project-site path on GitHub Pages. The repository name is
 * `pokemon-card-app`, so the site is served at
 * https://chavezirving91-spec.github.io/pokemon-card-app/
 */
const pagesBase = "/pokemon-card-app/";

export default defineConfig(({ command }) => ({
  plugins: [react()],
  // Dev stays at /. The production build (and GitHub Pages) uses the repo path.
  base: command === "build" ? pagesBase : "/",
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
}));
