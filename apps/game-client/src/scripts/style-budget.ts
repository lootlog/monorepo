import { transform, type Selector } from "lightningcss";

const PREFLIGHT_SELECTORS = 15;

const TAILWIND_FALLBACK_SELECTORS = 4;

function checkSelector(selector: Selector): boolean {
  let universal = true;
  let multipleAncestors = false;

  for (const part of selector) {
    if (part.type === "combinator") {
      universal = true;
    } else if (part.type === "pseudo-element") {
      if (universal && part.kind === "selection")
        throw new Error("Avoid ::selection variants");
    } else if (part.type === "pseudo-class") {
      if (part.kind === "has")
        throw new Error("Avoid :has() and Tailwind has-* variants");

      if (part.kind === "is" || part.kind === "where" || part.kind === "any") {
        multipleAncestors ||= part.selectors.length > 1;
        const alternatives = part.selectors.map(checkSelector);

        if (!alternatives.includes(true)) universal = false;
      } else {
        if (part.kind === "not") part.selectors.forEach(checkSelector);
        universal = false;
      }
    } else if (part.type !== "universal") {
      universal = false;
    }
  }

  if (universal && multipleAncestors)
    throw new Error("Use a single ancestor per universal selector");

  return universal;
}

export function checkStyleBudget(sheets: readonly Uint8Array[]) {
  let universal = 0;
  const limit = PREFLIGHT_SELECTORS + TAILWIND_FALLBACK_SELECTORS;

  for (const code of sheets) {
    transform({
      filename: "game-client.css",
      code,
      visitor: {
        Selector(selector) {
          if (checkSelector(selector)) universal++;
        },
      },
    });
  }

  if (universal > limit)
    throw new Error(
      `Universal subjects: ${universal} (limit ${limit}). Target a class inside the overlay.`,
    );
}

if (import.meta.main) {
  const { build } = await import("vite");
  const { gameClientViteConfig } = await import("../../vite.shared");
  const config = gameClientViteConfig("production");

  const result = await build({
    ...config,
    configFile: false,
    logLevel: "error",
    build: {
      ...config.build,
      write: false,
      rolldownOptions: { input: "src/index.css" },
    },
  });

  const sheets: Uint8Array[] = [];

  for (const bundle of [result].flat()) {
    if (!("output" in bundle)) continue;

    for (const asset of bundle.output) {
      if (asset.type !== "asset" || !asset.fileName.endsWith(".css")) continue;
      sheets.push(
        asset.source instanceof Uint8Array
          ? asset.source
          : new TextEncoder().encode(asset.source),
      );
    }
  }

  if (!sheets.length) throw new Error("Missing game client CSS");
  checkStyleBudget(sheets);
}
