import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { fumadocsMdx } from "fumadocs-mdx/vite";
import { defineConfig } from "vite";
import { docsMarkdownPaths, docsPaths } from "./src/lib/docs-paths.ts";

export default defineConfig({
  build: {
    assetsDir: "docs-assets",
  },
  server: {
    host: "0.0.0.0",
    port: 3005,
  },
  preview: {
    host: "0.0.0.0",
    port: 3005,
  },
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    fumadocsMdx(),
    tailwindcss(),
    tanstackStart({
      pages: [
        { path: "/api/search" },
        { path: "/llms.txt" },
        { path: "/llms-full.txt" },
        ...docsPaths.map((path) => ({ path })),
        ...docsMarkdownPaths.map((path) => ({ path })),
      ],
      prerender: {
        enabled: true,
        failOnError: true,
        crawlLinks: false,
        autoSubfolderIndex: false,
      },
      sitemap: {
        enabled: false,
      },
    }),
    viteReact({ compiler: true }),
  ],
});
