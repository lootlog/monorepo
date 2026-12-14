import { defineConfig } from "vitest/config";

const SIMULATION_SUITE_TIMEOUT_MS = 30_000;

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    testTimeout: SIMULATION_SUITE_TIMEOUT_MS,
  },
});
