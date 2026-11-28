import {
  CARD_HEIGHT,
  CARD_WIDTH,
  SAFE_MARGIN,
  columnsOf,
  fitHeadline,
  headlineOutline,
  label,
  ownerLine,
  round,
  vector,
  sharedValueSize,
  upper,
  type HeadlineBox,
  type WrappedCardContent,
} from "../wrapped-card-content.js";
import type { WrappedCardFonts } from "../wrapped-card-fonts.js";

const SUN = "#ffd23f";

const INK = "#16121c";

const CONTENT_WIDTH = CARD_WIDTH - 2 * SAFE_MARGIN;

const COLUMN_GAP = 28;

const BAND_TOP = 578;

const STICKER = { x: 1042, y: 132, radius: 104 };

const HEADLINE: HeadlineBox = {
  width: CONTENT_WIDTH,
  height: 196,
  maxSize: 190,
  leading: 0.98,
  tracking: -0.035,
};

const HEADLINE_MIDDLE = 330;

const BURST = `M${Array.from({ length: 36 }, (_, corner) => {
  const radius = corner % 2 ? 1 : 0.84;
  const angle = (corner / 36) * Math.PI * 2;

  return `${round(STICKER.radius * radius * Math.cos(angle))} ${round(STICKER.radius * radius * Math.sin(angle))}`;
}).join("L")}Z`;

const sticker = (content: WrappedCardContent, fonts: WrappedCardFonts) =>
  `<g transform="translate(${STICKER.x} ${STICKER.y}) rotate(11)"><path d="${BURST}" fill="${INK}"/>${label(
    fonts.poster,
    upper(content.titleLabel),
    { x: 0, y: -22, size: 17, anchor: "middle", tracking: 0.04 },
    { fill: SUN },
  )}${label(
    fonts.posterBlack,
    String(content.year),
    { x: 0, y: 34, size: 50, anchor: "middle", tracking: -0.03 },
    { fill: SUN },
  )}</g>`;

const band = (content: WrappedCardContent, fonts: WrappedCardFonts) => {
  const phrase = `${[content.brand, content.signOff].join("  /  ")}  /  `;
  const step = fonts.poster.width(phrase, 20);

  return `<rect y="${BAND_TOP}" width="${CARD_WIDTH}" height="${CARD_HEIGHT - BAND_TOP}" fill="${INK}"/>${vector(
    Array.from({ length: Math.ceil(CARD_WIDTH / step) + 1 }, (_, index) =>
      fonts.poster.outline(phrase, {
        x: round(SAFE_MARGIN + index * step),
        y: BAND_TOP + 33,
        size: 20,
      }),
    ).join(""),
    { fill: SUN },
  )}`;
};

export const posterCard = (
  content: WrappedCardContent,
  fonts: WrappedCardFonts,
) => {
  const headline = fitHeadline(fonts.posterBlack, content.title, HEADLINE);

  const columns = columnsOf(
    content.figures.length,
    SAFE_MARGIN,
    CONTENT_WIDTH + COLUMN_GAP,
  );

  const columnWidth = (columns[0]?.width ?? CONTENT_WIDTH) - COLUMN_GAP;

  const valueSize = sharedValueSize(
    fonts.poster,
    content.figures,
    columnWidth,
    40,
    -0.03,
  );

  const figures = content.figures
    .map((figure, index) => {
      const left = round(columns[index]?.left ?? SAFE_MARGIN);

      return `<rect x="${left}" y="456" width="${round(columnWidth)}" height="6" fill="${INK}"/>${label(
        fonts.uiBold,
        figure.label,
        { x: left, y: 494, size: 22 },
        { fill: INK },
      )}${label(
        fonts.poster,
        figure.value,
        { x: left, y: 542, size: valueSize, tracking: -0.03 },
        { fill: INK },
      )}`;
    })
    .join("");

  return [
    `<defs>`,
    `<pattern id="halftone" width="22" height="22" patternUnits="userSpaceOnUse">`,
    `<circle cx="11" cy="11" r="6" fill="${INK}"/>`,
    `</pattern>`,
    `<linearGradient id="fade" gradientUnits="userSpaceOnUse" x1="1200" y1="0" x2="520" y2="420">`,
    `<stop stop-color="#fff" stop-opacity="0.2"/>`,
    `<stop offset="1" stop-color="#fff" stop-opacity="0"/>`,
    `</linearGradient>`,
    `<mask id="corner">`,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#fade)"/>`,
    `</mask>`,
    `<clipPath id="sheet">`,
    `<rect width="${CARD_WIDTH}" height="${BAND_TOP}"/>`,
    `</clipPath>`,
    `</defs>`,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${SUN}"/>`,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#halftone)" mask="url(#corner)"/>`,
    `<g clip-path="url(#sheet)">`,
    `<circle cx="1190" cy="352" r="92" fill="none" stroke="${INK}" stroke-opacity="0.2" stroke-width="16"/>`,
    vector(
      fonts.posterBlack.outline(
        Array.from({ length: 6 }, () => "tytuł").join(" "),
        { x: -46, y: 122, size: 124, tracking: -0.03 },
      ),
      {
        fill: "none",
        stroke: INK,
        "stroke-width": 3,
        "stroke-opacity": 0.5,
        transform: "rotate(-4 600 120)",
      },
    ),
    `</g>`,
    sticker(content, fonts),
    content.owner
      ? label(
          fonts.poster,
          ownerLine(fonts.poster, content.owner, 26, 760),
          {
            x: SAFE_MARGIN,
            y: round(HEADLINE_MIDDLE - headline.height / 2 - 30),
            size: 26,
            tracking: -0.01,
          },
          { fill: INK },
        )
      : "",
    vector(
      headlineOutline(fonts.posterBlack, headline, HEADLINE, {
        x: SAFE_MARGIN - 4,
        middle: HEADLINE_MIDDLE,
      }),
      { fill: INK },
    ),
    figures,
    band(content, fonts),
  ].join("");
};
