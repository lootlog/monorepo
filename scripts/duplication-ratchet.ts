import { join, relative, resolve } from "node:path";

import { ratchetBudgets } from "./lint-ratchet.ts";

const repositoryRoot = resolve(import.meta.dir, "..");

const BASELINE = "scripts/duplication-baseline.json";

const SOURCE_ROOTS = [
  "apps/admin/src",
  "apps/developer/src",
  "apps/docs/src",
  "apps/game-client/src",
  "apps/landing/src",
  "apps/status/src",
  "apps/web/src",
  "apps/wiki/src",
  "packages/battle-ui/src",
  "packages/ui/src",
];

const SOURCE_FILES = new Bun.Glob("**/*.{ts,tsx}");

const EXCLUDED_FILE =
  /\.(test|gen|d)\.tsx?$|(^|\/)(translations|i18n|generated|locales|skills\/trees)\//u;

const WINDOW_LINES = 12;

const MIN_WINDOW_CHARACTERS = WINDOW_LINES * 14;

const MIN_LINE_CHARACTERS = 3;

const BARE_IDENTIFIER = /^\w+,?$/u;

type Sources = Readonly<Record<string, string>>;

type Counts = Readonly<Record<string, number>>;

const significantLines = (source: string): string[] =>
  source
    .split("\n")
    .map((line) => line.replaceAll(/\bll:/gu, "").replaceAll(/\s+/gu, ""))
    .filter(
      (line) =>
        line.length >= MIN_LINE_CHARACTERS &&
        !line.startsWith("import") &&
        !line.startsWith("}from") &&
        !BARE_IDENTIFIER.test(line),
    );

const windowsOf = (source: string): string[] => {
  const lines = significantLines(source);

  return Array.from(
    { length: Math.max(0, lines.length - WINDOW_LINES + 1) },
    (_, start) => lines.slice(start, start + WINDOW_LINES).join(""),
  ).filter((window) => window.length >= MIN_WINDOW_CHARACTERS);
};

export function duplicatedWindowCounts(sources: Sources): Counts {
  const windows = Object.entries(sources).map(
    ([file, source]) => [file, windowsOf(source)] as const,
  );

  const owners = new Map<string, Set<string>>();

  for (const [file, fileWindows] of windows) {
    for (const window of fileWindows) {
      const files = owners.get(window) ?? new Set();

      files.add(file);
      owners.set(window, files);
    }
  }

  return Object.fromEntries(
    windows
      .map(
        ([file, fileWindows]) =>
          [
            file,
            fileWindows.filter((window) => (owners.get(window)?.size ?? 0) > 1)
              .length,
          ] as const,
      )
      .filter(([, count]) => count > 0),
  );
}

async function readSources(): Promise<Sources> {
  const paths = (
    await Promise.all(
      SOURCE_ROOTS.map(async (root) =>
        (
          await Array.fromAsync(
            SOURCE_FILES.scan({ cwd: join(repositoryRoot, root) }),
          )
        ).map((file) => join(repositoryRoot, root, file)),
      ),
    )
  )
    .flat()
    .map((path) => relative(repositoryRoot, path))
    .filter((path) => !EXCLUDED_FILE.test(path));

  return Object.fromEntries(
    await Promise.all(
      paths.map(
        async (path) =>
          [path, await Bun.file(join(repositoryRoot, path)).text()] as const,
      ),
    ),
  );
}

async function main(): Promise<void> {
  const update = process.argv.includes("--update");
  const baselineFile = Bun.file(join(repositoryRoot, BASELINE));

  const ratchet = ratchetBudgets(
    await baselineFile.json(),
    duplicatedWindowCounts(await readSources()),
  );

  if (update && ratchet.shrunk.length > 0) {
    await Bun.write(
      baselineFile,
      `${JSON.stringify(ratchet.budgets, null, 2)}\n`,
    );
    console.warn(
      `Lowered the duplication budget of ${ratchet.shrunk.length} files.`,
    );
  }

  if (ratchet.grown.length > 0) {
    console.error(
      `These files repeat more code from another frontend file than ${BASELINE} allows (${WINDOW_LINES} matching lines count as one copy). Reuse the existing owner or move the shared part to components/common or packages/ui; the budget never grows:\n${ratchet.grown.join("\n")}`,
    );
  }

  if (!update && ratchet.shrunk.length > 0) {
    console.error(
      `These files repeat less code than ${BASELINE} allows. Run \`bun run duplication:ratchet --update\` to lock in the reduction:\n${ratchet.shrunk.join("\n")}`,
    );
  }

  if (ratchet.grown.length > 0 || (!update && ratchet.shrunk.length > 0))
    process.exit(1);
}

if (import.meta.main) await main();
