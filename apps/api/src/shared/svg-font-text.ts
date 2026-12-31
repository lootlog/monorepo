import { create, type Font, type Glyph } from "fontkit";

export type TextAnchor = "start" | "middle" | "end";

export interface OutlineTextOptions {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly anchor?: TextAnchor;
  readonly tracking?: number;
}

export interface OutlineFont {
  readonly capHeight: number;
  readonly width: (text: string, size: number, tracking?: number) => number;
  readonly fitSize: (
    text: string,
    maxWidth: number,
    maxSize: number,
    tracking?: number,
  ) => number;
  readonly truncate: (
    text: string,
    size: number,
    maxWidth: number,
    tracking?: number,
  ) => string;
  readonly outline: (text: string, options: OutlineTextOptions) => string;
}

interface PlacedGlyph {
  readonly glyph: Glyph;
  readonly scale: number;
  readonly advance: number;
}

export type FontVariation = Readonly<Record<string, number>>;

const ANCHOR_SHIFT: Record<TextAnchor, number> = {
  start: 0,
  middle: 0.5,
  end: 1,
};

const ELLIPSIS = "…";

const UNBREAKABLE_SPACES = /[  ]/g;

const isFont = (opened: ReturnType<typeof create>): opened is Font =>
  opened !== null && "layout" in opened;

const readFace = async (specifier: string) => {
  const path = Bun.resolveSync(specifier, import.meta.dir);
  const opened = create(Buffer.from(await Bun.file(path).bytes()));

  if (!isFont(opened)) throw new Error(`${specifier} is not a single font`);

  return opened;
};

const openedFaces = new Map<string, Promise<Font>>();

const openFace = async (specifier: string, variation: FontVariation) => {
  const opening = openedFaces.get(specifier) ?? readFace(specifier);

  openedFaces.set(specifier, opening);

  const face = await opening;

  const settings = Object.fromEntries(
    Object.entries(variation).filter(([axis]) => axis in face.variationAxes),
  );

  return Object.keys(settings).length > 0 ? face.getVariation(settings) : face;
};

const faceOf = (faces: readonly Font[], character: string) =>
  faces.find((face) =>
    face.hasGlyphForCodePoint(character.codePointAt(0) ?? 0),
  );

const runsByFace = (faces: readonly Font[], text: string) => {
  const runs: Array<{ face: Font; text: string }> = [];

  for (const character of text.replace(UNBREAKABLE_SPACES, " ")) {
    const face = faceOf(faces, character);
    const last = runs.at(-1);

    if (!face) continue;

    if (last?.face === face) last.text += character;
    else runs.push({ face, text: character });
  }

  return runs;
};

const placeGlyphs = (faces: readonly Font[], text: string): PlacedGlyph[] =>
  runsByFace(faces, text).flatMap((run) => {
    const scale = 1 / run.face.unitsPerEm;
    const laidOut = run.face.layout(run.text);

    return laidOut.glyphs.map((glyph, index) => ({
      glyph,
      scale,
      advance: (laidOut.positions[index]?.xAdvance ?? 0) * scale,
    }));
  });

const widthInEms = (glyphs: readonly PlacedGlyph[], tracking: number) =>
  glyphs.reduce((width, glyph) => width + glyph.advance, 0) +
  Math.max(0, glyphs.length - 1) * tracking;

export const loadOutlineFont = async (
  specifiers: readonly string[],
  variation: FontVariation = {},
): Promise<OutlineFont> => {
  const faces = await Promise.all(
    specifiers.map((specifier) => openFace(specifier, variation)),
  );

  const [primary] = faces;

  if (!primary) throw new Error("An outline font needs at least one face");

  const width = (text: string, size: number, tracking = 0) =>
    widthInEms(placeGlyphs(faces, text), tracking) * size;

  const truncate = (
    text: string,
    size: number,
    maxWidth: number,
    tracking = 0,
  ) => {
    if (width(text, size, tracking) <= maxWidth) return text;

    const characters = [...text];
    const cut = () => `${characters.join("").trimEnd()}${ELLIPSIS}`;

    while (characters.length > 0 && width(cut(), size, tracking) > maxWidth) {
      characters.pop();
    }

    return cut();
  };

  return {
    capHeight: primary.capHeight / primary.unitsPerEm,
    width,
    truncate,
    fitSize: (text, maxWidth, maxSize, tracking = 0) =>
      Math.min(maxSize, maxWidth / Math.max(width(text, 1, tracking), 1e-6)),
    outline: (text, { x, y, size, anchor = "start", tracking = 0 }) => {
      const glyphs = placeGlyphs(faces, text);

      let pen = x - widthInEms(glyphs, tracking) * size * ANCHOR_SHIFT[anchor];

      return glyphs
        .map(({ glyph, scale, advance }) => {
          const data = glyph.path
            .scale(scale * size, -scale * size)
            .translate(pen, y)
            .toSVG();

          pen += (advance + tracking) * size;

          return data;
        })
        .join("");
    },
  };
};
