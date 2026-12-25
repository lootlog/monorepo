import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react({ compiler: true }), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  define: {
    "import.meta.env.VITE_AUTH_SERVICE_URL": '"http://localhost/api/auth"',
    "import.meta.env.VITE_API_URL": '"http://localhost/api/lootlog"',
    "import.meta.env.VITE_GATEWAY_URL": '"http://localhost"',
    "import.meta.env.VITE_BATTLELOG_API_URL":
      '"http://localhost/api/battlelog"',
    "import.meta.env.VITE_LOOTLOG_APP_URL": '"http://localhost"',
    "import.meta.env.VITE_GAME_CLIENT_VERSION": '"game-client-test"',
    "import.meta.env.VITE_GATEWAY_SOCKET_PATH": '"/gateway/ws"',
  },
  test: {
    env: {
      VITE_COMMIT_SHA: "0123456789abcdef0123456789abcdef01234567",
      VITE_BUILD_TIMESTAMP: "2026-07-23T10:20:30.000Z",
      VITE_GAME_CLIENT_PACKAGE_VERSION: "1.0.1-test",
    },
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    css: true,
    pool: "vmForks",
    vmMemoryLimit: "1GB",
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          include: ["src/**/*.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "dom",
          environment: "happy-dom",
          include: ["src/**/*.test.tsx"],
        },
      },
    ],
  },
});
