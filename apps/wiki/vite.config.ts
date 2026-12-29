import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { defineConfig } from "vite";

export function createWikiViteConfig() {
  return defineConfig({
    server: {
      host: "0.0.0.0",
      port: 3006,
    },
    preview: {
      host: "0.0.0.0",
      port: 3006,
    },
    resolve: {
      tsconfigPaths: true,
    },
    plugins: [
      tailwindcss(),
      cloudflare({
        viteEnvironment: { name: "ssr" },
      }),
      tanstackStart(),
      viteReact({ compiler: true }),
    ],
  });
}

export default createWikiViteConfig();
