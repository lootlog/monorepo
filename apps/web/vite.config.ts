import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { changelogFile } from "./vite.changelog-file.ts";

const vendorChunkGroups = {
  "vendor-react": [
    "/node_modules/react/",
    "/node_modules/react-dom/",
    "/node_modules/scheduler/",
  ],
  "vendor-tanstack": [
    "/node_modules/@tanstack/react-query",
    "/node_modules/@tanstack/react-query-devtools",
    "/node_modules/@tanstack/react-router",
    "/node_modules/@tanstack/router-core",
    "/node_modules/@tanstack/react-table",
    "/node_modules/@tanstack/react-virtual",
    "/node_modules/@tanstack/query-core",
  ],
  "vendor-forms": [
    "/node_modules/react-hook-form/",
    "/node_modules/@hookform/resolvers/",
    "/node_modules/zod/",
  ],
  "vendor-i18n": ["/node_modules/i18next/", "/node_modules/react-i18next/"],
  "vendor-dates": [
    "/node_modules/date-fns/",
    "/node_modules/react-day-picker/",
  ],
  "vendor-icons": ["/node_modules/lucide-react/"],
  "vendor-ui": [
    "/node_modules/@radix-ui/",
    "/node_modules/cmdk/",
    "/node_modules/sonner/",
  ],
  "vendor-style": [
    "/node_modules/class-variance-authority/",
    "/node_modules/cn/",
    "/node_modules/clsx/",
    "/node_modules/tw-animate-css/",
  ],
  "vendor-lottie": ["/node_modules/lottie-react/", "/node_modules/lottie-web/"],
} as const;

function getChunkNameFromGroups(
  id: string,
  groups: Record<string, readonly string[]>,
) {
  for (const [chunkName, modulePaths] of Object.entries(groups)) {
    if (modulePaths.some((modulePath) => id.includes(modulePath))) {
      return chunkName;
    }
  }
}

function getVendorChunkName(id: string) {
  return getChunkNameFromGroups(id, vendorChunkGroups);
}

export default defineConfig({
  test: {
    env: { VITE_AUTH_SERVICE_URL: "http://auth.test" },
    setupFiles: "./src/test/setup.ts",
    pool: "vmForks",
    vmMemoryLimit: "1GB",
  },
  server: {
    hmr: { path: "/web-hmr" },
    port: 3000,
    host: "0.0.0.0",
  },
  preview: {
    port: 3000,
    host: "0.0.0.0",
  },
  resolve: {
    alias: [
      {
        find: "@/components",
        replacement: path.resolve(import.meta.dirname, "./src/components"),
      },
      {
        find: "@/config",
        replacement: path.resolve(import.meta.dirname, "./src/config"),
      },
      {
        find: "@/constants",
        replacement: path.resolve(import.meta.dirname, "./src/constants"),
      },
      {
        find: "@/contexts",
        replacement: path.resolve(import.meta.dirname, "./src/contexts"),
      },
      {
        find: "@/features",
        replacement: path.resolve(import.meta.dirname, "./src/features"),
      },
      {
        find: "@/hooks",
        replacement: path.resolve(import.meta.dirname, "./src/hooks"),
      },
      {
        find: "@/i18n",
        replacement: path.resolve(import.meta.dirname, "./src/i18n"),
      },
      {
        find: "@/lib",
        replacement: path.resolve(import.meta.dirname, "./src/lib"),
      },
      {
        find: "@/navigation",
        replacement: path.resolve(import.meta.dirname, "./src/navigation"),
      },
      {
        find: "@/store",
        replacement: path.resolve(import.meta.dirname, "./src/store"),
      },
      {
        find: "@/themes",
        replacement: path.resolve(import.meta.dirname, "./src/themes"),
      },
      {
        find: "@/types",
        replacement: path.resolve(import.meta.dirname, "./src/types"),
      },
      {
        find: "@/utils",
        replacement: path.resolve(import.meta.dirname, "./src/utils"),
      },
    ],
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react-dom/client"],
  },
  build: {
    rollupOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "vendor-react",
              test: (id) => getVendorChunkName(id) === "vendor-react",
              priority: 1,
            },
            { name: getVendorChunkName, debugName: "vendors" },
            { name: "api", test: "/packages/client/src/generated/main.ts" },
            { name: "translations", test: "/apps/web/src/i18n/config.ts" },
            {
              name: "filters",
              test: "/apps/web/src/components/common/filter-bar.tsx",
            },
            { name: "schema", test: "/packages/schema/src/http-scalars.ts" },
            { name: "session", test: "/apps/web/src/lib/auth-client.ts" },
            {
              name: "battle-list",
              test: "/battle-panel-battles-list/battle-panel-battles-skeleton.tsx",
            },
            {
              name: "routes",
              test: "/src/routeTree.gen.ts",
              includeDependenciesRecursively: true,
            },
          ],
        },
      },
    },
  },
  plugins: [
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    react({ compiler: true }),
    tailwindcss(),
    changelogFile(),
  ],
  base: "/",
});
