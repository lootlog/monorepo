import type { WrappedTitle } from "@lootlog/domain/wrapped";
import titleNames from "@lootlog/domain/wrapped-title-names.json" with { type: "json" };
import {
  wrappedHeadlineFigures,
  type WrappedHeadlineFigure,
} from "@lootlog/schema/wrapped-headline";
import { upperFirst } from "es-toolkit";
import type { UserWrappedPayload } from "#src/contracts/loots/wrapped-schemas";
import type {
  OutlineFont,
  OutlineTextOptions,
  TextAnchor,
} from "#src/shared/svg-font-text";

export const CARD_WIDTH = 1200;

export const CARD_HEIGHT = 630;

export const SAFE_MARGIN = 56;

const TITLE_NAMES: Record<WrappedTitle, string> = titleNames;

const OWNER_NAME_LIMIT = 48;

const OWNER_WORLD_SHARE = 0.34;

const LOCALE = "pl-PL";

export interface WrappedCardContent {
  readonly brand: string;
  readonly year: number;
  readonly owner: { readonly name: string; readonly world: string } | null;
  readonly titleLabel: string;
  readonly title: string;
  readonly figures: ReadonlyArray<WrappedHeadlineFigure>;
  readonly signOff: string;
}

export const wrappedCardContent = (
  payload: UserWrappedPayload,
  title: WrappedTitle,
): WrappedCardContent => ({
  brand: `Lootlog Wrapped ${payload.year}`,
  year: payload.year,
  owner: payload.character
    ? {
        name: [...payload.character.name].slice(0, OWNER_NAME_LIMIT).join(""),
        world: upperFirst(payload.character.world),
      }
    : null,
  titleLabel: "Tytuł roku",
  title: TITLE_NAMES[title],
  figures: wrappedHeadlineFigures(payload),
  signOff: "lootlog.pl",
});

export const upper = (text: string) => text.toLocaleUpperCase(LOCALE);

export const round = (value: number) => Math.round(value * 10) / 10;

type SvgAttributes = Readonly<Record<string, string | number>>;

const attributesOf = (attributes: SvgAttributes) =>
  Object.entries(attributes)
    .map(([name, value]) => ` ${name}="${value}"`)
    .join("");

export const vector = (data: string, attributes: SvgAttributes) =>
  `<path d="${data}"${attributesOf(attributes)}/>`;

export const label = (
  font: OutlineFont,
  body: string,
  placement: OutlineTextOptions,
  attributes: SvgAttributes,
) => vector(font.outline(body, placement), attributes);

export const ownerLine = (
  font: OutlineFont,
  owner: NonNullable<WrappedCardContent["owner"]>,
  size: number,
  maxWidth: number,
  tracking = 0,
) => {
  const world = ` · ${font.truncate(owner.world, size, maxWidth * OWNER_WORLD_SHARE, tracking)}`;

  const name = font.truncate(
    owner.name,
    size,
    maxWidth - font.width(world, size, tracking),
    tracking,
  );

  return `${name}${world}`;
};

export interface HeadlineBox {
  readonly width: number;
  readonly height: number;
  readonly maxSize: number;
  readonly leading: number;
  readonly tracking?: number;
}

export interface FittedHeadline {
  readonly lines: readonly string[];
  readonly size: number;
  readonly width: number;
  readonly height: number;
}

const lineBreaks = (text: string) => {
  const words = text.split(" ").filter((word) => word.length > 0);

  return [
    [words.join(" ")],
    ...words
      .slice(1)
      .map((_, index) => [
        words.slice(0, index + 1).join(" "),
        words.slice(index + 1).join(" "),
      ]),
  ];
};

const blockHeight = (font: OutlineFont, lines: number, leading: number) =>
  font.capHeight + (lines - 1) * leading;

export const fitHeadline = (
  font: OutlineFont,
  text: string,
  box: HeadlineBox,
): FittedHeadline => {
  const tracking = box.tracking ?? 0;

  const fitted = lineBreaks(text).map((lines) => {
    const widest = Math.max(
      ...lines.map((line) => font.width(line, 1, tracking)),
    );

    const size = Math.min(
      box.maxSize,
      box.width / widest,
      box.height / blockHeight(font, lines.length, box.leading),
    );

    return {
      lines,
      size,
      width: widest * size,
      height: blockHeight(font, lines.length, box.leading) * size,
    };
  });

  return fitted.reduce((best, candidate) =>
    candidate.size > best.size * 1.04 ? candidate : best,
  );
};

export const headlineOutline = (
  font: OutlineFont,
  headline: FittedHeadline,
  box: HeadlineBox,
  placement: {
    readonly x: number;
    readonly middle: number;
    readonly anchor?: TextAnchor;
  },
) => {
  const top = placement.middle - headline.height / 2;

  return headline.lines
    .map((line, index) =>
      font.outline(line, {
        x: placement.x,
        y: top + (font.capHeight + index * box.leading) * headline.size,
        size: headline.size,
        anchor: placement.anchor,
        tracking: box.tracking,
      }),
    )
    .join("");
};

export const columnsOf = (count: number, left: number, width: number) =>
  Array.from({ length: count }, (_, index) => ({
    left: left + (index * width) / count,
    width: width / count,
  }));

export const spread = (index: number, salt: number) => {
  const wave = Math.sin(index * 12.9898 + salt * 78.233) * 43_758.5453;

  return wave - Math.floor(wave);
};

export const sharedValueSize = (
  font: OutlineFont,
  figures: WrappedCardContent["figures"],
  maxWidth: number,
  maxSize: number,
  tracking = 0,
) =>
  Math.min(
    ...figures.map((figure) =>
      font.fitSize(figure.value, maxWidth, maxSize, tracking),
    ),
  );
