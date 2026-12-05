import { once } from "es-toolkit";
import { loadOutlineFont } from "#src/shared/svg-font-text";

const SUBSETS = ["latin", "latin-ext"] as const;

const variableFiles = (family: string, axes = "wght") =>
  SUBSETS.map(
    (subset) =>
      `@fontsource-variable/${family}/files/${family}-${subset}-${axes}-normal.woff2`,
  );

const staticFiles = (family: string) =>
  SUBSETS.map(
    (subset) =>
      `@fontsource/${family}/files/${family}-${subset}-400-normal.woff2`,
  );

const ARCHIVO = variableFiles("archivo");

const withFallback = (files: readonly string[]) => [...files, ...ARCHIVO];

const DISPLAY_OPTICAL_SIZE = 144;

const variable = (family: string, weight: number, axes?: string) =>
  loadOutlineFont(withFallback(variableFiles(family, axes)), {
    wght: weight,
    opsz: DISPLAY_OPTICAL_SIZE,
  });

export const loadWrappedCardFonts = once(async () => {
  const [
    ui,
    uiBold,
    forge,
    forgeBlack,
    serif,
    serifBlack,
    poster,
    posterBlack,
    pixel,
    nave,
    naveBlack,
    arcane,
  ] = await Promise.all([
    loadOutlineFont(ARCHIVO, { wght: 500 }),
    loadOutlineFont(ARCHIVO, { wght: 700 }),
    variable("big-shoulders-display", 700),
    variable("big-shoulders-display", 900),
    variable("fraunces", 600, "opsz"),
    variable("fraunces", 900, "opsz"),
    variable("unbounded", 700),
    variable("unbounded", 900),
    loadOutlineFont(withFallback(staticFiles("jersey-15"))),
    variable("cinzel", 600),
    variable("cinzel", 900),
    loadOutlineFont(withFallback(staticFiles("marcellus"))),
  ]);

  return {
    ui,
    uiBold,
    forge,
    forgeBlack,
    serif,
    serifBlack,
    poster,
    posterBlack,
    pixel,
    nave,
    naveBlack,
    arcane,
  };
});

export type WrappedCardFonts = Awaited<ReturnType<typeof loadWrappedCardFonts>>;
