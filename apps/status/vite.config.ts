import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  build: {
    outDir: "dist/client",
  },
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
    viteReact({ include: /\.(js|jsx|ts|tsx)$/, compiler: true }),
  ],
});
