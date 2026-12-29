import { defineConfig } from "vitest/config";
import base from "./vite.config.ts";

const url = process.env.HERO_SEARCH_API_URL;

const gateway = process.env.VITE_GATEWAY_URL;

if (
  !url ||
  !gateway ||
  [url, gateway].some((value) => new URL(value).hostname !== "127.0.0.1")
)
  throw new Error("Run bun run test:hero-search with its isolated services");

export default defineConfig({
  ...base,
  test: {
    ...base.test,
    include: ["src/features/guild/hero-runs/live-hero-search.e2e.tsx"],
    environment: "happy-dom",
    environmentOptions: { happyDOM: { url } },
    env: { ...base.test?.env, VITE_API_URL: url, VITE_GATEWAY_URL: gateway },
    testTimeout: 45_000,
  },
});
