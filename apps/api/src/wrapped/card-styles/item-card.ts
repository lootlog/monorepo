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
  type HeadlineBox,
  type WrappedCardContent,
} from "../wrapped-card-content.js";
import type { WrappedCardFonts } from "../wrapped-card-fonts.js";

const LEGEND = "#ff5a36";

const STAT = "#7cfc8a";

const PARCHMENT = "#d8e0d2";

const TIP = { left: SAFE_MARGIN, top: 106, width: 812, height: 402 };

const TIP_PADDING = 30;

const TIP_RIGHT = TIP.left + TIP.width;

const INNER_LEFT = TIP.left + TIP_PADDING;

const INNER_RIGHT = TIP_RIGHT - TIP_PADDING;

const BEAM_X = 1034;

const SLOT = { size: 116, top: 132 };

const STAT_TOP = 426;

const STAT_ROW = 42;

const STAT_GAP = 44;

const HEADLINE: HeadlineBox = {
  width: TIP.width - 2 * TIP_PADDING,
  height: 150,
  maxSize: 230,
  leading: 0.8,
};

const HEADLINE_MIDDLE = 274;

const SHADOW_OFFSET = 6;

const PIXELS = Array.from({ length: 22 }, (_, index) => {
  const side = spread(index, 31) < 0.5 ? -1 : 1;
  const size = 4 + Math.floor(spread(index, 32) * 3) * 2;

  return [
    `<rect x="${Math.round(BEAM_X + side * (46 + spread(index, 33) * 96))}" y="${Math.round(250 + spread(index, 34) * 330)}" width="${size}" height="${size}" fill="${spread(index, 35) < 0.3 ? "#fff" : LEGEND}" fill-opacity="${round(0.35 + spread(index, 36) * 0.6)}"/>`,
  ].join("");
}).join("");

const RAYS = Array.from({ length: 12 }, (_, index) => {
  const from = ((index * 30 - 6) * Math.PI) / 180;
  const to = ((index * 30 + 6) * Math.PI) / 180;

  return `M0 0L${round(120 * Math.cos(from))} ${round(120 * Math.sin(from))}L${round(120 * Math.cos(to))} ${round(120 * Math.sin(to))}Z`;
}).join("");

const slot = () => {
  const left = BEAM_X - SLOT.size / 2;
  const middle = SLOT.top + SLOT.size / 2;

  return [
    `<path d="${RAYS}" transform="translate(${BEAM_X} ${middle})" fill="url(#rays)"/>`,
    `<rect x="${left - 8}" y="${SLOT.top - 8}" width="${SLOT.size + 16}" height="${SLOT.size + 16}" fill="${LEGEND}" fill-opacity="0.55" filter="url(#aura)"/>`,
    `<rect x="${left - 4}" y="${SLOT.top - 4}" width="${SLOT.size + 8}" height="${SLOT.size + 8}" fill="#070a08"/>`,
    `<rect x="${left}" y="${SLOT.top}" width="${SLOT.size}" height="${SLOT.size}" fill="#3a4a40"/>`,
    `<rect x="${left + 4}" y="${SLOT.top + 4}" width="${SLOT.size - 8}" height="${SLOT.size - 8}" fill="#1b2620"/>`,
    `<g transform="translate(${BEAM_X} ${middle}) rotate(45)">`,
    `<rect x="-28" y="-28" width="56" height="56" fill="${LEGEND}"/>`,
    `<path d="M-28 -28h56v8h-48v48h-8Z" fill="#fff" fill-opacity="0.55"/>`,
    `<path d="M28 28h-56v-10h46v-46h10Z" fill="#000" fill-opacity="0.35"/>`,
    `</g>`,
  ].join("");
};

const experience = () =>
  [
    `<rect x="${SAFE_MARGIN}" y="556" width="${TIP.width}" height="20" fill="#3a4a40"/>`,
    `<rect x="${SAFE_MARGIN + 4}" y="560" width="${TIP.width - 8}" height="12" fill="url(#xp)"/>`,
  ].join("");

export const itemCard = (
  content: WrappedCardContent,
  fonts: WrappedCardFonts,
) => {
  const headline = fitHeadline(fonts.pixel, content.title, HEADLINE);

  const placed = (offset: number) =>
    headlineOutline(fonts.pixel, headline, HEADLINE, {
      x: INNER_LEFT + offset,
      middle: HEADLINE_MIDDLE + offset,
    });

  const cellWidth = (INNER_RIGHT - INNER_LEFT - STAT_GAP) / 2;

  const stats = content.figures
    .map((figure, index) => {
      const left = INNER_LEFT + (index % 2) * (cellWidth + STAT_GAP);
      const baseline = STAT_TOP + Math.floor(index / 2) * STAT_ROW;

      return `${label(
        fonts.pixel,
        figure.label,
        { x: round(left), y: baseline, size: 36 },
        { fill: "#9fb39f" },
      )}${label(
        fonts.pixel,
        figure.value,
        { x: round(left + cellWidth), y: baseline, size: 36, anchor: "end" },
        { fill: STAT },
      )}`;
    })
    .join("");

  const bound = content.owner
    ? ownerLine(fonts.pixel, content.owner, 30, TIP.width - 190)
    : "Związany z właścicielem na stałe";

  return [
    `<defs>`,
    `<pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse">`,
    `<path d="M0 0h28v2h-28ZM0 0v28h2v-28Z" fill="#fff" fill-opacity="0.035"/>`,
    `</pattern>`,
    `<pattern id="scan" width="6" height="6" patternUnits="userSpaceOnUse">`,
    `<rect y="4" width="6" height="2" fill="#000" fill-opacity="0.2"/>`,
    `</pattern>`,
    `<pattern id="xp" width="20" height="12" patternUnits="userSpaceOnUse" x="${SAFE_MARGIN + 4}">`,
    `<rect width="16" height="12" fill="${STAT}"/>`,
    `<rect x="16" width="4" height="12" fill="#3fae52"/>`,
    `</pattern>`,
    `<linearGradient id="beam" x1="0" y1="0" x2="1" y2="0">`,
    `<stop stop-color="${LEGEND}" stop-opacity="0"/>`,
    `<stop offset="0.3" stop-color="${LEGEND}"/>`,
    `<stop offset="0.5" stop-color="#fff"/>`,
    `<stop offset="0.7" stop-color="${LEGEND}"/>`,
    `<stop offset="1" stop-color="${LEGEND}" stop-opacity="0"/>`,
    `</linearGradient>`,
    `<radialGradient id="rays">`,
    `<stop offset="0.4" stop-color="${LEGEND}" stop-opacity="0.6"/>`,
    `<stop offset="1" stop-color="${LEGEND}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<filter id="aura" x="-60%" y="-60%" width="220%" height="220%">`,
    `<feGaussianBlur stdDeviation="22"/>`,
    `</filter>`,
    `<filter id="haze" x="-300%" y="-10%" width="700%" height="120%">`,
    `<feGaussianBlur stdDeviation="34"/>`,
    `</filter>`,
    `</defs>`,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="#0e1512"/>`,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#grid)"/>`,
    `<rect x="${BEAM_X - 30}" y="-40" width="60" height="${CARD_HEIGHT + 80}" fill="${LEGEND}" fill-opacity="0.6" filter="url(#haze)"/>`,
    `<rect x="${BEAM_X - 30}" width="60" height="${CARD_HEIGHT}" fill="url(#beam)"/>`,
    PIXELS,
    slot(),
    `<rect x="${TIP.left - 12}" y="${TIP.top - 12}" width="${TIP.width + 24}" height="${TIP.height + 24}" fill="${LEGEND}" fill-opacity="0.4" filter="url(#aura)"/>`,
    `<rect x="${TIP.left - 8}" y="${TIP.top - 8}" width="${TIP.width + 16}" height="${TIP.height + 16}" fill="#000"/>`,
    `<rect x="${TIP.left - 4}" y="${TIP.top - 4}" width="${TIP.width + 8}" height="${TIP.height + 8}" fill="${LEGEND}"/>`,
    `<rect x="${TIP.left}" y="${TIP.top}" width="${TIP.width}" height="${TIP.height}" fill="#06080a"/>`,
    label(
      fonts.pixel,
      content.brand,
      { x: SAFE_MARGIN - 8, y: 80, size: 38 },
      { fill: PARCHMENT },
    ),
    label(
      fonts.pixel,
      content.titleLabel,
      { x: INNER_LEFT, y: TIP.top + 60, size: 52 },
      { fill: LEGEND },
    ),
    label(
      fonts.pixel,
      "* legendarny *",
      { x: INNER_RIGHT, y: TIP.top + 58, size: 32, anchor: "end" },
      { fill: LEGEND },
    ),
    vector(placed(SHADOW_OFFSET), { fill: LEGEND }),
    vector(placed(0), { fill: "#fff" }),
    `<rect x="${INNER_LEFT}" y="${STAT_TOP - 42}" width="${INNER_RIGHT - INNER_LEFT}" height="2" fill="${PARCHMENT}" fill-opacity="0.16"/>`,
    stats,
    label(
      fonts.pixel,
      bound,
      { x: SAFE_MARGIN - 8, y: 546, size: 30 },
      { fill: "#c9a227" },
    ),
    label(
      fonts.pixel,
      content.signOff,
      { x: TIP_RIGHT + 8, y: 546, size: 30, anchor: "end" },
      { fill: PARCHMENT },
    ),
    experience(),
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#scan)"/>`,
  ].join("");
};
