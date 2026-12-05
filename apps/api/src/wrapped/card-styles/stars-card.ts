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
  spread,
  upper,
  type HeadlineBox,
  type WrappedCardContent,
} from "../wrapped-card-content.js";
import type { WrappedCardFonts } from "../wrapped-card-fonts.js";

const MIST = "#e8ecff";

const MINT = "#bff5e4";

const RIGHT = CARD_WIDTH - SAFE_MARGIN;

const CONTENT_WIDTH = CARD_WIDTH - 2 * SAFE_MARGIN;

const COLUMN_GAP = 32;

const HEADLINE: HeadlineBox = {
  width: CONTENT_WIDTH,
  height: 214,
  maxSize: 176,
  leading: 1.04,
  tracking: -0.025,
};

const HEADLINE_MIDDLE = 292;

const FIGURES_TOP = 486;

const QUIET_ZONES = [
  [0, 56, CARD_WIDTH, 100],
  [0, 130, 320, 200],
  [0, 384, 800, 474],
  [0, FIGURES_TOP, CARD_WIDTH, FIGURES_TOP + 96],
] as const;

const STARS = Array.from({ length: 140 }, (_, index) => ({
  x: round(spread(index, 11) * CARD_WIDTH),
  y: round(spread(index, 12) * CARD_HEIGHT),
  radius: round(0.5 + spread(index, 13) ** 3 * 2.1),
  opacity: round(0.35 + spread(index, 14) * 0.6),
})).filter(
  (star) =>
    !QUIET_ZONES.some(
      ([left, top, right, bottom]) =>
        star.x >= left && star.x <= right && star.y >= top && star.y <= bottom,
    ),
);

const GLINTS = [
  [1010, 150, 13],
  [822, 172, 8],
  [1118, 398, 9],
  [612, 64, 7],
  [318, 566, 6],
] as const;

const glint = ([x, y, reach]: (typeof GLINTS)[number]) =>
  [
    `<path d="M${x - reach} ${y}Q${x} ${y} ${x} ${y - reach}Q${x} ${y} ${x + reach} ${y}Q${x} ${y} ${x} ${y + reach}Q${x} ${y} ${x - reach} ${y}Z" fill="#fff"/>`,
  ].join("");

const aurora = (
  id: string,
  color: string,
  opacity: number,
  placement: string,
) =>
  [
    `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="${placement}">`,
    `<stop stop-color="${color}" stop-opacity="${opacity}"/>`,
    `<stop offset="0.55" stop-color="${color}" stop-opacity="${round(opacity * 0.4)}"/>`,
    `<stop offset="1" stop-color="${color}" stop-opacity="0"/>`,
    `</radialGradient>`,
  ].join("");

const sky = () =>
  `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="#050814"/>${[
    "green",
    "violet",
    "pink",
  ]
    .map(
      (id) =>
        `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#${id})"/>`,
    )
    .join("")}${STARS.map(
    (star) =>
      `<circle cx="${star.x}" cy="${star.y}" r="${star.radius}" fill="#fff" fill-opacity="${star.opacity}"/>`,
  ).join("")}<g filter="url(#twinkle)">${GLINTS.map(glint).join("")}</g>`;

export const starsCard = (
  content: WrappedCardContent,
  fonts: WrappedCardFonts,
) => {
  const headline = fitHeadline(fonts.posterBlack, content.title, HEADLINE);

  const headlineData = headlineOutline(fonts.posterBlack, headline, HEADLINE, {
    x: SAFE_MARGIN - 3,
    middle: HEADLINE_MIDDLE,
  });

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
    38,
    -0.02,
  );

  const figures = content.figures
    .map((figure, index) => {
      const left = round(columns[index]?.left ?? SAFE_MARGIN);

      return `<rect x="${left}" y="${FIGURES_TOP}" width="${round(columnWidth)}" height="1" fill="${MIST}" fill-opacity="0.3"/>${label(
        fonts.ui,
        figure.label,
        { x: left, y: FIGURES_TOP + 36, size: 22 },
        { fill: MIST, "fill-opacity": 0.9 },
      )}${label(
        fonts.poster,
        figure.value,
        { x: left, y: FIGURES_TOP + 82, size: valueSize, tracking: -0.02 },
        { fill: MINT },
      )}`;
    })
    .join("");

  return [
    `<defs>`,
    aurora("green", "#1fe0a8", 0.46, "translate(150 20) scale(640 300)"),
    aurora("violet", "#6a5cff", 0.5, "translate(1180 300) scale(620 360)"),
    aurora("pink", "#ff5fb0", 0.42, "translate(330 700) scale(620 250)"),
    `<linearGradient id="dawn" x1="0" y1="0" x2="1" y2="0.18">`,
    `<stop stop-color="#c9ffe9"/>`,
    `<stop offset="0.45" stop-color="#fff"/>`,
    `<stop offset="1" stop-color="#ffd1f3"/>`,
    `</linearGradient>`,
    `<filter id="halo" x="-10%" y="-30%" width="120%" height="160%">`,
    `<feGaussianBlur stdDeviation="18"/>`,
    `</filter>`,
    `<filter id="twinkle" x="-50%" y="-50%" width="200%" height="200%">`,
    `<feGaussianBlur stdDeviation="3" result="soft"/>`,
    `<feMerge>`,
    `<feMergeNode in="soft"/>`,
    `<feMergeNode in="SourceGraphic"/>`,
    `</feMerge>`,
    `</filter>`,
    `</defs>`,
    sky(),
    label(
      fonts.uiBold,
      upper(content.brand),
      { x: SAFE_MARGIN, y: 86, size: 21, tracking: 0.16 },
      { fill: MINT },
    ),
    label(
      fonts.uiBold,
      content.signOff,
      { x: RIGHT, y: 86, size: 21, anchor: "end", tracking: 0.04 },
      { fill: MIST, "fill-opacity": 0.85 },
    ),
    label(
      fonts.poster,
      content.titleLabel,
      {
        x: SAFE_MARGIN,
        y: round(HEADLINE_MIDDLE - headline.height / 2 - 30),
        size: 25,
      },
      { fill: MIST },
    ),
    vector(headlineData, {
      fill: "#96d7ff",
      "fill-opacity": 0.6,
      filter: "url(#halo)",
    }),
    vector(headlineData, { fill: "url(#dawn)" }),
    content.owner
      ? label(
          fonts.poster,
          ownerLine(fonts.poster, content.owner, 26, CONTENT_WIDTH),
          {
            x: SAFE_MARGIN,
            y: round(HEADLINE_MIDDLE + headline.height / 2 + 56),
            size: 26,
          },
          { fill: MIST },
        )
      : "",
    figures,
  ].join("");
};
