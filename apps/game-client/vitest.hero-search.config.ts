import { defineConfig } from "vitest/config";
import baseConfig from "./vitest.config.ts";

const url = process.env.HERO_SEARCH_API_URL;

if (!url || new URL(url).hostname !== "127.0.0.1")
  throw new Error("Run bun run test:hero-search with its isolated services");

export default defineConfig({
  ...baseConfig,
  define: {
    ...baseConfig.define,
    "import.meta.env.VITE_AUTH_SERVICE_URL": JSON.stringify(
      process.env.HERO_SEARCH_PLAYER === "partner" ? url + "/partner" : url,
    ),
    "import.meta.env.VITE_API_URL": JSON.stringify(url),
  },
  test: {
    ...baseConfig.test,
    setupFiles: ["./src/test/setup-dom.ts"],
    include: ["src/features/hero-runs/live-hero-search.e2e.tsx"],
    environmentOptions: { happyDOM: { url } },
  },
});
