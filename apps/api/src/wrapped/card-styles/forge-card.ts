import {
  CARD_HEIGHT,
  CARD_WIDTH,
  SAFE_MARGIN,
  fitHeadline,
  headlineOutline,
  label,
  ownerLine,
  round,
  vector,
  spread,
  upper,
  type HeadlineBox,
  type WrappedCardContent,
} from "../wrapped-card-content.js";
import type { WrappedCardFonts } from "../wrapped-card-fonts.js";

const ASH = "#f4e9dc";

const GLOW = "#ffc04a";

const MOLTEN = "#ff5a1f";

const RIGHT = CARD_WIDTH - SAFE_MARGIN;

const ROWS_LEFT = 836;

const ROW_HEIGHT = 86;

const HEADLINE: HeadlineBox = {
  width: ROWS_LEFT - 64 - SAFE_MARGIN,
  height: 268,
  maxSize: 236,
  leading: 0.9,
  tracking: -0.005,
};

const HEADLINE_MIDDLE = 338;

const SPARKS = Array.from({ length: 60 }, (_, index) => {
  const rise = spread(index, 1);

  return {
    x: round(40 + spread(index, 2) * 1120),
    y: round(612 - rise * rise * 400),
    radius: round(1.2 + spread(index, 3) * 2.6),
    opacity: round(0.25 + (1 - rise) * 0.65),
  };
}).filter(
  (spark) => spark.y > 556 || (spark.x < ROWS_LEFT - 24 && spark.y < 440),
);

const sparks = () =>
  SPARKS.map(
    (spark) =>
      `<circle cx="${spark.x}" cy="${spark.y}" r="${spark.radius}" fill="${spark.radius > 2.8 ? "#fff6d8" : GLOW}" fill-opacity="${spark.opacity}"/>`,
  ).join("");

export const forgeCard = (
  content: WrappedCardContent,
  fonts: WrappedCardFonts,
) => {
  const headline = fitHeadline(fonts.forgeBlack, content.title, HEADLINE);

  const headlineData = headlineOutline(fonts.forgeBlack, headline, HEADLINE, {
    x: SAFE_MARGIN - 4,
    middle: HEADLINE_MIDDLE,
  });

  const rowsTop = round(
    HEADLINE_MIDDLE - (content.figures.length * ROW_HEIGHT) / 2 + 4,
  );

  const rows = content.figures
    .map((figure, index) => {
      const top = rowsTop + index * ROW_HEIGHT;

      return `<rect x="${ROWS_LEFT}" y="${top}" width="${RIGHT - ROWS_LEFT}" height="1" fill="${ASH}" fill-opacity="0.24"/>${label(
        fonts.ui,
        figure.label,
        { x: ROWS_LEFT, y: top + 54, size: 25 },
        { fill: ASH, "fill-opacity": 0.86 },
      )}${label(
        fonts.forgeBlack,
        figure.value,
        { x: RIGHT, y: top + 62, size: 54, anchor: "end", tracking: 0.01 },
        { fill: index === 1 ? GLOW : ASH },
      )}`;
    })
    .join("");

  return [
    `<defs>`,
    `<linearGradient id="iron" x1="0" y1="0" x2="0" y2="1">`,
    `<stop stop-color="#1d1613"/>`,
    `<stop offset="1" stop-color="#14100e"/>`,
    `</linearGradient>`,
    `<radialGradient id="ember" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(600 770) scale(980 470)">`,
    `<stop stop-color="#ff7a2a"/>`,
    `<stop offset="0.22" stop-color="${MOLTEN}"/>`,
    `<stop offset="0.4" stop-color="#8a1d08"/>`,
    `<stop offset="0.72" stop-color="#8a1d08" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<linearGradient id="heat" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0.1" stop-color="#fff6d8"/>`,
    `<stop offset="0.4" stop-color="${GLOW}"/>`,
    `<stop offset="0.72" stop-color="${MOLTEN}"/>`,
    `<stop offset="1" stop-color="#96200a"/>`,
    `</linearGradient>`,
    `<linearGradient id="hearth" x1="0" y1="0" x2="0" y2="1">`,
    `<stop stop-color="${MOLTEN}" stop-opacity="0"/>`,
    `<stop offset="1" stop-color="${GLOW}" stop-opacity="0.5"/>`,
    `</linearGradient>`,
    `<filter id="blaze" x="-20%" y="-40%" width="140%" height="180%">`,
    `<feGaussianBlur stdDeviation="26"/>`,
    `</filter>`,
    `<filter id="spark" x="-50%" y="-50%" width="200%" height="200%">`,
    `<feGaussianBlur stdDeviation="2.4" result="halo"/>`,
    `<feMerge>`,
    `<feMergeNode in="halo"/>`,
    `<feMergeNode in="SourceGraphic"/>`,
    `</feMerge>`,
    `</filter>`,
    `</defs>`,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#iron)"/>`,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#ember)"/>`,
    `<rect y="${CARD_HEIGHT - 90}" width="${CARD_WIDTH}" height="90" fill="url(#hearth)"/>`,
    `<g filter="url(#spark)">`,
    sparks(),
    `</g>`,
    label(
      fonts.uiBold,
      upper(content.brand),
      { x: SAFE_MARGIN, y: 86, size: 21, tracking: 0.16 },
      { fill: GLOW },
    ),
    label(
      fonts.uiBold,
      content.signOff,
      { x: RIGHT, y: 86, size: 21, anchor: "end", tracking: 0.04 },
      { fill: ASH, "fill-opacity": 0.78 },
    ),
    label(
      fonts.forge,
      upper(content.titleLabel),
      {
        x: SAFE_MARGIN,
        y: round(HEADLINE_MIDDLE - headline.height / 2 - 30),
        size: 34,
        tracking: 0.09,
      },
      { fill: ASH },
    ),
    vector(headlineData, {
      fill: MOLTEN,
      "fill-opacity": 0.5,
      filter: "url(#blaze)",
    }),
    vector(headlineData, { fill: "url(#heat)" }),
    content.owner
      ? label(
          fonts.forge,
          ownerLine(fonts.forge, content.owner, 40, HEADLINE.width),
          {
            x: SAFE_MARGIN,
            y: round(HEADLINE_MIDDLE + headline.height / 2 + 74),
            size: 40,
            tracking: 0.01,
          },
          { fill: ASH },
        )
      : "",
    rows,
  ].join("");
};
