export const CARD_FONT_FAMILY = "DejaVu Sans, Arial, sans-serif";

export const escapeSvgText = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character] ?? character,
  );

const GLYPH_WIDTHS = new Map(
  (
    [
      [" \u00a0", 0.35],
      ["iljIł.,:;'!|", 0.4],
      ["frt()[]-", 0.5],
      ["mwMW", 1.05],
    ] as const
  ).flatMap(([characters, width]) =>
    Array.from(characters, (character) => [character, width] as const),
  ),
);

const glyphWidth = (character: string) =>
  GLYPH_WIDTHS.get(character) ??
  (character === character.toLowerCase() ? 0.72 : 0.8);

export const cardTextWidth = (
  body: string,
  size: number,
  letterSpacing = 0,
) => {
  let width = 0;

  for (const character of body) {
    width = width + glyphWidth(character) * size + letterSpacing;
  }

  return width;
};

export const fitCardText = (
  body: string,
  size: number,
  maxWidth: number,
  letterSpacing = 0,
) => {
  const ellipsisWidth = glyphWidth("…") * size;
  let width = 0;
  let cut = 0;

  for (const character of body) {
    width = width + glyphWidth(character) * size + letterSpacing;

    if (width > maxWidth) return body.slice(0, cut).trimEnd() + "…";

    if (width + ellipsisWidth + letterSpacing <= maxWidth)
      cut += character.length;
  }

  return body;
};
