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

const LEAD = "#120c10";

const CREAM = "#fff6dc";

const LINEN = "#efe6d6";

const EMBER = "#ff5a36";

const RIGHT = CARD_WIDTH - SAFE_MARGIN;

const CONTENT_WIDTH = CARD_WIDTH - 2 * SAFE_MARGIN;

const WINDOW = {
  left: 64,
  top: 40,
  width: 1072,
  height: 380,
  spring: 190,
  rise: 640,
};

const COLUMNS = 16;

const ROWS = 6;

const CELL_WIDTH = WINDOW.width / COLUMNS;

const CELL_HEIGHT = WINDOW.height / ROWS;

const HUES = [8, 26, -14, 8, 282, 172];

const COLUMN_GAP = 32;

const HEADLINE: HeadlineBox = {
  width: 860,
  height: 150,
  maxSize: 128,
  leading: 1.04,
  tracking: 0.01,
};

const HEADLINE_MIDDLE = 248;

const ARCH = [
  `M${WINDOW.left} ${WINDOW.top + WINDOW.height}V${WINDOW.top + WINDOW.spring}A${WINDOW.rise} ${WINDOW.spring * 1.5} 0 0 1 ${CARD_WIDTH / 2} ${WINDOW.top}A${WINDOW.rise} ${WINDOW.spring * 1.5} 0 0 1 ${WINDOW.left + WINDOW.width} ${WINDOW.top + WINDOW.spring}V${WINDOW.top + WINDOW.height}Z`,
].join("");

const jitter = (index: number, last: number, cell: number, salt: number) =>
  index > 0 && index < last ? (spread(salt, 41) - 0.5) * cell * 0.7 : 0;

const LATTICE = Array.from(
  { length: (ROWS + 1) * (COLUMNS + 1) },
  (_, index) => {
    const column = index % (COLUMNS + 1);
    const row = Math.floor(index / (COLUMNS + 1));

    return [
      round(
        WINDOW.left +
          column * CELL_WIDTH +
          jitter(column, COLUMNS, CELL_WIDTH, index * 2),
      ),
      round(
        WINDOW.top +
          row * CELL_HEIGHT +
          jitter(row, ROWS, CELL_HEIGHT, index * 2 + 1),
      ),
    ] as const;
  },
);

const corner = (index: number) => LATTICE[index] ?? ([0, 0] as const);

const shard = (
  points: ReadonlyArray<readonly [number, number]>,
  index: number,
) => {
  const hue = HUES[Math.floor(spread(index, 42) * HUES.length)] ?? 8;
  const saturation = Math.floor(70 + spread(index, 43) * 22);
  const lightness = Math.floor(30 + spread(index, 44) * 30);

  return `<path d="M${points.map(([x, y]) => `${x} ${y}`).join("L")}Z" fill="hsl(${(hue + 360) % 360},${saturation}%,${lightness}%)"/>`;
};

const SHARDS = Array.from({ length: ROWS * COLUMNS }, (_, cell) => {
  const origin = Math.floor(cell / COLUMNS) * (COLUMNS + 1) + (cell % COLUMNS);

  const quad = [
    corner(origin),
    corner(origin + 1),
    corner(origin + COLUMNS + 2),
    corner(origin + COLUMNS + 1),
  ] as const;

  const halves =
    spread(cell, 45) < 0.5
      ? [
          [quad[0], quad[1], quad[2]],
          [quad[0], quad[2], quad[3]],
        ]
      : [
          [quad[0], quad[1], quad[3]],
          [quad[1], quad[2], quad[3]],
        ];

  return halves.map((points, half) => shard(points, cell * 2 + half)).join("");
}).join("");

const RAYS = [
  [300, 150],
  [470, 110],
  [690, 170],
]
  .map(([start = 0, spreadWidth = 0]) =>
    [
      `<path d="M${start} ${WINDOW.top}h${Math.round(spreadWidth * 0.5)}L${start + 380 + spreadWidth} ${WINDOW.top + WINDOW.height}h${-spreadWidth * 1.6}Z"/>`,
    ].join(""),
  )
  .join("");

export const glassCard = (
  content: WrappedCardContent,
  fonts: WrappedCardFonts,
) => {
  const headline = fitHeadline(fonts.naveBlack, content.title, HEADLINE);

  const placed = (drop: number) =>
    headlineOutline(fonts.naveBlack, headline, HEADLINE, {
      x: CARD_WIDTH / 2,
      middle: HEADLINE_MIDDLE + drop,
      anchor: "middle",
    });

  const columns = columnsOf(
    content.figures.length,
    SAFE_MARGIN + 8,
    CONTENT_WIDTH - 16 + COLUMN_GAP,
  );

  const columnWidth = (columns[0]?.width ?? CONTENT_WIDTH) - COLUMN_GAP;

  const valueSize = sharedValueSize(
    fonts.nave,
    content.figures,
    columnWidth * 0.62,
    38,
  );

  const figures = content.figures
    .map((figure, index) => {
      const left = round(columns[index]?.left ?? SAFE_MARGIN);

      return `${label(
        fonts.ui,
        figure.label,
        { x: left, y: 496, size: 22 },
        { fill: LINEN, "fill-opacity": 0.88 },
      )}${label(
        fonts.nave,
        figure.value,
        {
          x: round(left + columnWidth),
          y: 498,
          size: valueSize,
          anchor: "end",
        },
        { fill: "#ffa38f" },
      )}<rect x="${left}" y="516" width="${round(columnWidth)}" height="1" fill="${LINEN}" fill-opacity="0.26"/>`;
    })
    .join("");

  return [
    `<defs>`,
    `<radialGradient id="vault" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(600 0) scale(900 340)">`,
    `<stop stop-color="#3a2a4a"/>`,
    `<stop offset="1" stop-color="#3a2a4a" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<radialGradient id="shade" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(600 ${HEADLINE_MIDDLE + 6}) scale(${round(headline.width / 2 + 170)} 204)">`,
    `<stop stop-color="#0c070e" stop-opacity="0.9"/>`,
    `<stop offset="0.7" stop-color="#0c070e" stop-opacity="0.84"/>`,
    `<stop offset="1" stop-color="#0c070e" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<linearGradient id="sheen" x1="0" y1="0" x2="0.7" y2="1">`,
    `<stop stop-color="#fff" stop-opacity="0.24"/>`,
    `<stop offset="0.4" stop-color="#fff" stop-opacity="0"/>`,
    `</linearGradient>`,
    `<clipPath id="arch">`,
    `<path d="${ARCH}"/>`,
    `</clipPath>`,
    `<filter id="bloom" x="-10%" y="-20%" width="120%" height="140%">`,
    `<feGaussianBlur stdDeviation="20"/>`,
    `</filter>`,
    `<filter id="aureole" x="-10%" y="-40%" width="120%" height="180%">`,
    `<feGaussianBlur stdDeviation="16"/>`,
    `</filter>`,
    `</defs>`,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="#15101a"/>`,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#vault)"/>`,
    `<path d="${ARCH}" fill="${EMBER}" fill-opacity="0.5" filter="url(#bloom)"/>`,
    `<g clip-path="url(#arch)">`,
    `<g stroke="${LEAD}" stroke-width="3" stroke-linejoin="round">`,
    SHARDS,
    `</g>`,
    `<g fill="#fff0c8" fill-opacity="0.1">`,
    RAYS,
    `</g>`,
    `<path d="${ARCH}" fill="url(#sheen)"/>`,
    `<path d="${ARCH}" fill="url(#shade)"/>`,
    `</g>`,
    `<path d="${ARCH}" fill="none" stroke="#5a4833" stroke-width="14" stroke-linejoin="round"/>`,
    `<path d="${ARCH}" fill="none" stroke="${LEAD}" stroke-width="8" stroke-linejoin="round"/>`,
    label(
      fonts.nave,
      upper(content.titleLabel),
      {
        x: CARD_WIDTH / 2,
        y: round(HEADLINE_MIDDLE - headline.height / 2 - 34),
        size: 23,
        anchor: "middle",
        tracking: 0.26,
      },
      { fill: LINEN },
    ),
    vector(placed(0), {
      fill: EMBER,
      "fill-opacity": 0.9,
      filter: "url(#aureole)",
    }),
    vector(placed(5), { fill: LEAD }),
    vector(placed(0), { fill: CREAM }),
    content.owner
      ? label(
          fonts.nave,
          ownerLine(fonts.nave, content.owner, 27, 700, 0.02),
          {
            x: CARD_WIDTH / 2,
            y: round(HEADLINE_MIDDLE + headline.height / 2 + 56),
            size: 27,
            anchor: "middle",
            tracking: 0.02,
          },
          { fill: LINEN },
        )
      : "",
    figures,
    label(
      fonts.uiBold,
      upper(content.brand),
      { x: SAFE_MARGIN + 8, y: 572, size: 19, tracking: 0.16 },
      { fill: "#ffa38f" },
    ),
    label(
      fonts.uiBold,
      content.signOff,
      { x: RIGHT - 8, y: 572, size: 19, anchor: "end", tracking: 0.04 },
      { fill: LINEN, "fill-opacity": 0.85 },
    ),
  ].join("");
};
