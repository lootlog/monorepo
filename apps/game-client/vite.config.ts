import { gameClientViteConfig } from "./vite.shared.ts";
import { defineConfig, loadEnv } from "vite";
import path from "node:path";
import monkey from "vite-plugin-monkey";
import { visualizer } from "rollup-plugin-visualizer";
import { nonGameSubdomains } from "./extension/matches.ts";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, "");
  const shared = gameClientViteConfig(mode);

  const shouldAnalyzeBundle = env.ANALYZE === "1";

  return {
    ...shared,
    define: {
      ...shared.define,
      "import.meta.env.VITE_GAME_CLIENT_URL":
        JSON.stringify(env.GAME_CLIENT_URL) ?? "undefined",
    },
    server: {
      host: "localhost",
      open: true,
      hmr: {
        port: 3001,
        protocol: "ws",
      },
    },
    plugins: [
      ...(shared.plugins ?? []),
      monkey({
        entry: "src/main.tsx",
        scriptFile: "@lootlog/game-client.user.js",
        userscript: {
          icon: "https://lootlog.pl/brand/lootlog-icon-192.png",
          namespace: "npm/vite-plugin-monkey",
          author: "Wildstylez & friends",
          name: "@lootlog/game-client",
          "run-at": "document-end",
          match: [
            "https://*.margonem.pl",
            "https://*.margonem.com",
            "https://*.margonem.pl/*",
            "https://*.margonem.com/*",
          ],
          exclude: [
            "",
            ...nonGameSubdomains.map((subdomain) => `${subdomain}.`),
          ].map((prefix) => `http*://${prefix}margonem.*/*`),
        },
      }),
      ...(shouldAnalyzeBundle
        ? [
            visualizer({
              filename: path.resolve(
                import.meta.dirname,
                "../../artifacts/game-client/bundle-stats.html",
              ),
              gzipSize: true,
              brotliSize: true,
            }),
          ]
        : []),
    ],
  };
});
