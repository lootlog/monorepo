import { join } from "node:path";

export async function embedEarlyCapture(template) {
  const entry = join(import.meta.dirname, "start-early-capture.ts");

  const { outputs } = await Bun.build({
    entrypoints: [entry],
    files: {
      [entry]:
        'import { startEarlyCapture } from "../lib/margonem-runtime/early-capture"; startEarlyCapture();',
    },
    target: "browser",
    format: "iife",
    minify: true,
  });

  if (outputs.length !== 1)
    throw new Error("Early capture must be a self-contained script");

  const source = await outputs[0].text();

  const installer = await Bun.file(
    new URL("../templates/early-capture.js", import.meta.url),
  ).text();

  const bootstrap = installer.replace('"$GAME_CLIENT_EARLY_CAPTURE$"', () =>
    JSON.stringify(source),
  );

  const headerEnd = "// ==/UserScript==";

  return template.replace(headerEnd, () => `${headerEnd}\n\n${bootstrap}`);
}
