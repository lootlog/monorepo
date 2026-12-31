import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { embedEarlyCapture } from "./embed-early-capture.mjs";

const __filename = fileURLToPath(import.meta.url);

const __dirname = dirname(__filename);

const packageJson = JSON.parse(
  readFileSync(join(__dirname, "../../package.json"), "utf8"),
);

const src = join(__dirname, "../templates/entrypoint.js");

const dest = join(__dirname, "../../dist/@lootlog/entrypoint.user.js");

const file = readFileSync(src, "utf8");

const url = process.env.GAME_CLIENT_URL;

const entrypointUrl = url ? new URL("entrypoint.user.js", url).href : "none";

const version = packageJson.version;

const updatedFile = file
  .replaceAll("$GAME_CLIENT_ENTRYPOINT_URL$", entrypointUrl)
  .replace("$GAME_CLIENT_URL$", url ?? "sample-url")
  .replace("$GAME_CLIENT_VERSION$", version);

writeFileSync(dest, await embedEarlyCapture(updatedFile), "utf8");

process.stdout.write(`Copied ${src} to ${dest}\n`);
