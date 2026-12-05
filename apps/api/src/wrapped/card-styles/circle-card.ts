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

const VOID = "#0a0714";

const RUNE = "#ff6b9d";

const ARC = "#b06bff";

const PALE = "#e9e4ff";

const RIGHT = CARD_WIDTH - SAFE_MARGIN;

const CENTER_X = 378;

const CENTER_Y = CARD_HEIGHT / 2;

const UNIT = 3.5;

const ROWS_LEFT = 824;

const ROW_HEIGHT = 84;

const HEADLINE: HeadlineBox = {
  width: 628,
  height: 224,
  maxSize: 150,
  leading: 1.1,
};

const polar = (radius: number, degrees: number) => {
  const angle = (degrees * Math.PI) / 180;

  return `${round(radius * Math.cos(angle))} ${round(radius * Math.sin(angle))}`;
};

const triangle = (rotation: number) =>
  `M${[0, 1, 2].map((corner) => polar(74, rotation + corner * 120 - 90)).join("L")}Z`;

const RUNES = Array.from({ length: 20 }, (_, index) => {
  const strokes = Array.from(
    { length: 4 },
    (__, stroke) =>
      `L${round(spread(index * 4 + stroke, 21) * 6 - 3)} ${round(-spread(index * 4 + stroke, 22) * 8)}`,
  ).join("");

  return `<path d="M0 0${strokes}" transform="rotate(${index * 18}) translate(0 -79)"/>`;
}).join("");

const TICKS = Array.from(
  { length: 12 },
  (_, index) => `M${polar(46, index * 30)}L${polar(52, index * 30)}`,
).join("");

const SEALS = Array.from({ length: 6 }, (_, index) => {
  const [x, y] = polar(74, index * 60 - 90).split(" ");

  return `<circle cx="${x}" cy="${y}" r="4.5" fill="${VOID}"/>`;
}).join("");

const rings = (color: string, width: number, opacity: number) =>
  [
    `<g transform="translate(${CENTER_X} ${CENTER_Y}) scale(${UNIT})" fill="none" stroke="${color}" stroke-width="${width}" stroke-opacity="${opacity}" stroke-linecap="round" stroke-linejoin="round">`,
    `<g transform="rotate(-8)">`,
    `<circle r="97"/>`,
    `<circle r="90" stroke-dasharray="1.5 5"/>`,
    RUNES,
    `<circle r="77"/>`,
    `</g>`,
    `<g transform="rotate(14)">`,
    `<path d="${triangle(0)}${triangle(180)}"/>`,
    SEALS,
    `</g>`,
    `<g transform="rotate(-20)">`,
    `<circle r="52" stroke-dasharray="9 4"/>`,
    `<circle r="46"/>`,
    `<path d="${TICKS}"/>`,
    `</g>`,
    `</g>`,
  ].join("");

const RINGS = [rings(ARC, 3.4, 0.24), rings(RUNE, 0.8, 1)].join("");

export const circleCard = (
  content: WrappedCardContent,
  fonts: WrappedCardFonts,
) => {
  const headline = fitHeadline(fonts.arcane, content.title, HEADLINE);

  const headlineData = headlineOutline(fonts.arcane, headline, HEADLINE, {
    x: CENTER_X,
    middle: CENTER_Y,
    anchor: "middle",
  });

  const rowsTop = round(CENTER_Y - (content.figures.length * ROW_HEIGHT) / 2);

  const rows = content.figures
    .map((figure, index) => {
      const top = rowsTop + index * ROW_HEIGHT;

      return `${label(
        fonts.ui,
        figure.label,
        { x: ROWS_LEFT, y: top + 52, size: 24 },
        { fill: PALE, "fill-opacity": 0.88 },
      )}${label(
        fonts.arcane,
        figure.value,
        { x: RIGHT, y: top + 56, size: 44, anchor: "end" },
        { fill: "#ffb3cb" },
      )}<rect x="${ROWS_LEFT}" y="${top + ROW_HEIGHT - 1}" width="${RIGHT - ROWS_LEFT}" height="1" fill="${RUNE}" fill-opacity="0.38"/>`;
    })
    .join("");

  return [
    `<defs>`,
    `<radialGradient id="aether" gradientUnits="userSpaceOnUse" cx="${CENTER_X}" cy="${CENTER_Y}" r="345">`,
    `<stop stop-color="#34196c"/>`,
    `<stop offset="0.6" stop-color="#1d103f"/>`,
    `<stop offset="1" stop-color="${VOID}"/>`,
    `</radialGradient>`,
    `<radialGradient id="hush" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${CENTER_X} ${CENTER_Y}) scale(${round(headline.width / 2 + 110)} ${round(headline.height / 2 + 96)})">`,
    `<stop stop-color="${VOID}" stop-opacity="0.93"/>`,
    `<stop offset="0.62" stop-color="${VOID}" stop-opacity="0.86"/>`,
    `<stop offset="1" stop-color="${VOID}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<filter id="summon" x="-20%" y="-50%" width="140%" height="200%">`,
    `<feGaussianBlur stdDeviation="14"/>`,
    `</filter>`,
    `<filter id="shine" x="-10%" y="-30%" width="120%" height="160%">`,
    `<feGaussianBlur stdDeviation="4"/>`,
    `</filter>`,
    `</defs>`,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#aether)"/>`,
    RINGS,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#hush)"/>`,
    label(
      fonts.arcane,
      upper(content.titleLabel),
      {
        x: CENTER_X,
        y: round(CENTER_Y - headline.height / 2 - 34),
        size: 24,
        anchor: "middle",
        tracking: 0.24,
      },
      { fill: "#ffb3cb" },
    ),
    vector(headlineData, { fill: ARC, filter: "url(#summon)" }),
    vector(headlineData, {
      fill: RUNE,
      "fill-opacity": 0.9,
      filter: "url(#shine)",
    }),
    vector(headlineData, {
      fill: "#fff",
      stroke: "#fff",
      "stroke-width": 1.6,
      "stroke-linejoin": "round",
    }),
    content.owner
      ? label(
          fonts.arcane,
          ownerLine(fonts.arcane, content.owner, 28, HEADLINE.width - 40),
          {
            x: CENTER_X,
            y: round(CENTER_Y + headline.height / 2 + 58),
            size: 28,
            anchor: "middle",
          },
          { fill: PALE },
        )
      : "",
    label(
      fonts.uiBold,
      upper(content.brand),
      { x: RIGHT, y: 86, size: 21, anchor: "end", tracking: 0.16 },
      { fill: "#ffb3cb" },
    ),
    rows,
    label(
      fonts.uiBold,
      content.signOff,
      { x: RIGHT, y: 566, size: 21, anchor: "end", tracking: 0.04 },
      { fill: PALE, "fill-opacity": 0.85 },
    ),
  ].join("");
};
