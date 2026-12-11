import { loadEnv, type UserConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { execFileSync } from "node:child_process";
import path from "node:path";
import gameClientPackage from "./package.json" with { type: "json" };

const BROWSER_TARGETS = ["chrome109", "edge109", "firefox128", "safari16.4"];

const checkedOutCommitSha = () => {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: import.meta.dirname,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
};

export function gameClientViteConfig(mode: string): UserConfig {
  const env = loadEnv(mode, import.meta.dirname, "");

  const useFastLocalMinifier =
    env.FAST_BUILD === "1" || process.env.FAST_BUILD === "1";

  const commitSha = env.VITE_COMMIT_SHA || checkedOutCommitSha();

  const runtimeVersion =
    env.VITE_GAME_CLIENT_VERSION ||
    commitSha ||
    process.env.npm_package_version ||
    "development";

  const buildTimestamp = new Date().toISOString();

  return {
    define: {
      "import.meta.env.VITE_BUILD_TIMESTAMP": JSON.stringify(buildTimestamp),
      "import.meta.env.VITE_COMMIT_SHA": JSON.stringify(commitSha),
      "import.meta.env.VITE_GAME_CLIENT_PACKAGE_VERSION": JSON.stringify(
        gameClientPackage.version,
      ),
      "import.meta.env.VITE_GAME_CLIENT_VERSION":
        JSON.stringify(runtimeVersion),
    },
    resolve: {
      alias: [
        { find: "@", replacement: path.resolve(import.meta.dirname, "./src") },
        {
          find: /^use-sync-external-store\/shim\/with-selector(\.js)?$/,
          replacement: path.resolve(
            import.meta.dirname,
            "./src/shims/use-sync-external-store-with-selector.ts",
          ),
        },
        {
          find: /^use-sync-external-store\/shim(\/index)?(\.js)?$/,
          replacement: "react",
        },
      ],
    },
    build: {
      minify: useFastLocalMinifier ? "oxc" : "terser",
      sourcemap: false,
      terserOptions: {
        compress: {
          drop_debugger: true,
          passes: 1,
        },
      },
      target: BROWSER_TARGETS,
      cssTarget: BROWSER_TARGETS,
    },
    plugins: [react({ compiler: true }), tailwindcss()],
  };
}
