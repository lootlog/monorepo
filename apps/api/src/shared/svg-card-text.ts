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

const GLYPH_WIDTHS: ReadonlyArray<readonly [string, number]> = [
  [" \u00a0", 0.35],
  ["iljIł.,:;'!|", 0.4],
  ["frt()[]-", 0.5],
  ["mwMW", 1.05],
];

const glyphWidth = (character: string) =>
  GLYPH_WIDTHS.find(([characters]) => characters.includes(character))?.[1] ??
  (character === character.toLowerCase() ? 0.72 : 0.8);

export const cardTextWidth = (body: string, size: number, letterSpacing = 0) =>
  [...body].reduce(
    (width, character) => width + glyphWidth(character) * size + letterSpacing,
    0,
  );

export const fitCardText = (
  body: string,
  size: number,
  maxWidth: number,
  letterSpacing = 0,
) => {
  if (cardTextWidth(body, size, letterSpacing) <= maxWidth) return body;

  const characters = [...body];
  const cut = () => `${characters.join("").trimEnd()}…`;

  while (
    characters.length > 0 &&
    cardTextWidth(cut(), size, letterSpacing) > maxWidth
  ) {
    characters.pop();
  }

  return cut();
};
