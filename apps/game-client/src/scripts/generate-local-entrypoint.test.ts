import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const temporaryDirectories: string[] = [];

const generatorPath = path.resolve(
  process.cwd(),
  "src/scripts/generate-local-entrypoint.mjs",
);

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { force: true, recursive: true })),
  );
});

describe("generate-local-entrypoint", () => {
  it("generates an independently installable loader for the local bundle", async () => {
    const temporaryDirectory = await mkdtemp(
      path.join(tmpdir(), "game-client-local-entrypoint-"),
    );

    temporaryDirectories.push(temporaryDirectory);

    const outputPath = path.join(
      temporaryDirectory,
      "game-client-local.user.js",
    );

    const result = spawnSync(
      "bun",
      [
        generatorPath,
        "--output",
        outputPath,
        "--bundle-url",
        "http://127.0.0.1:4173/@lootlog/game-client.user.js",
      ],
      { encoding: "utf8" },
    );

    expect(result.status, result.stderr).toBe(0);
    const userscript = await readFile(outputPath, "utf8");
    expect(userscript).toMatch(/^\/\/ ==UserScript==/);
    expect(userscript).toContain("// @name       @lootlog/game-client-local");
    expect(userscript).toContain("// @grant      GM_xmlhttpRequest");
    expect(userscript).toContain("// @connect    127.0.0.1");
    const request = vi.fn();
    const release = vi.fn();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    document.addEventListener("lootlog:cancel-early-capture", release, {
      once: true,
    });

    const insert = vi
      .spyOn(document.documentElement, "append")
      .mockImplementation(() => {
        throw new TypeError("Inline script blocked");
      });

    new Function("GM_xmlhttpRequest", userscript)(request);
    expect(insert).toHaveBeenCalledBefore(request);
    expect(request).toHaveBeenCalledOnce();
    const download = request.mock.calls[0]![0];
    expect(new URL(download.url)).toMatchObject({
      origin: "http://127.0.0.1:4173",
      pathname: "/@lootlog/game-client.user.js",
    });
    download.ontimeout();
    expect(release).toHaveBeenCalledOnce();
  });
});
