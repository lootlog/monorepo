import {
  CARD_HEIGHT,
  CARD_WIDTH,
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

const GOLD = "#e9b949";

const NEON = "#ff3d7f";

const BULB = "#ffe9a8";

const CREAM = "#f6e7c8";

const CENTER = CARD_WIDTH / 2;

const CABINET = { left: 124, top: 186, width: 952, height: 196 };

const CABINET_MIDDLE = CABINET.top + CABINET.height / 2;

const FIGURES = { left: 150, width: 820, gap: 30 };

const WHEEL = { x: 1150, y: 646, radius: 178 };

const CHIPS = ["#b3202f", "#2b4bd6", "#16121c", "#7a3fb8"];

const HEADLINE: HeadlineBox = {
  width: CABINET.width - 150,
  height: CABINET.height - 64,
  maxSize: 170,
  leading: 0.9,
  tracking: 0.005,
};

const wedge = (index: number) => {
  const from = (index * 10 * Math.PI) / 180;
  const to = ((index + 1) * 10 * Math.PI) / 180;

  return [
    `<path d="M0 0L${round(WHEEL.radius * Math.cos(from))} ${round(WHEEL.radius * Math.sin(from))}A${WHEEL.radius} ${WHEEL.radius} 0 0 1 ${round(WHEEL.radius * Math.cos(to))} ${round(WHEEL.radius * Math.sin(to))}Z" fill="${index % 2 ? "#16121c" : "#b3202f"}"/>`,
  ].join("");
};

const ROULETTE = [
  `<g transform="translate(${WHEEL.x} ${WHEEL.y}) rotate(4)" opacity="0.72">`,
  `<circle r="${WHEEL.radius + 18}" fill="#3d2408"/>`,
  `<circle r="${WHEEL.radius + 8}" fill="${GOLD}"/>`,
  Array.from({ length: 36 }, (_, index) => wedge(index)).join(""),
  `<circle r="${round(WHEEL.radius * 0.2)}" fill="${GOLD}"/>`,
  `<circle r="${round(WHEEL.radius * 0.17)}" fill="#0d3b26"/>`,
  `</g>`,
].join("");

const bulbs = (
  inset: number,
  color: string,
  size: number,
  shift: number,
  opacity: number,
) =>
  [
    `<rect x="${inset}" y="${inset}" width="${CARD_WIDTH - 2 * inset}" height="${CARD_HEIGHT - 2 * inset}" rx="${44 - inset}" fill="none" stroke="${color}" stroke-width="${size}" stroke-linecap="round" stroke-dasharray="0 23.4" stroke-dashoffset="${shift}" stroke-opacity="${opacity}"/>`,
  ].join("");

const chip = (x: number, y: number, color: string) =>
  [
    `<circle cx="${x}" cy="${y}" r="19" fill="${color}"/>`,
    `<circle cx="${x}" cy="${y}" r="16" fill="none" stroke="${CREAM}" stroke-width="5" stroke-dasharray="6.3 6.27"/>`,
    `<circle cx="${x}" cy="${y}" r="9" fill="none" stroke="${CREAM}" stroke-opacity="0.7" stroke-width="1.5"/>`,
  ].join("");

const payLine = (side: 1 | -1) => {
  const edge =
    side === 1 ? CABINET.left + 20 : CABINET.left + CABINET.width - 20;

  return `<path d="M${edge} ${CABINET_MIDDLE - 15}L${edge + side * 24} ${CABINET_MIDDLE}L${edge} ${CABINET_MIDDLE + 15}Z"/>`;
};

export const casinoCard = (
  content: WrappedCardContent,
  fonts: WrappedCardFonts,
) => {
  const headline = fitHeadline(fonts.forgeBlack, content.title, HEADLINE);

  const headlineData = headlineOutline(fonts.forgeBlack, headline, HEADLINE, {
    x: CENTER,
    middle: CABINET_MIDDLE,
    anchor: "middle",
  });

  const neon = fonts.forge.outline(upper(content.titleLabel), {
    x: CENTER,
    y: 112,
    size: 56,
    anchor: "middle",
    tracking: 0.08,
  });

  const columns = columnsOf(
    content.figures.length,
    FIGURES.left,
    FIGURES.width + FIGURES.gap,
  );

  const columnWidth = (columns[0]?.width ?? FIGURES.width) - FIGURES.gap;

  const valueSize = sharedValueSize(
    fonts.uiBold,
    content.figures,
    columnWidth - 52,
    36,
  );

  const figures = content.figures
    .map((figure, index) => {
      const left = round(columns[index]?.left ?? FIGURES.left);

      return [
        chip(left + 19, 496, CHIPS[index % CHIPS.length] ?? NEON),
        label(
          fonts.ui,
          figure.label,
          { x: left + 52, y: 483, size: 21 },
          { fill: CREAM },
        ),
        label(
          fonts.uiBold,
          figure.value,
          { x: left + 52, y: 520, size: valueSize },
          { fill: BULB },
        ),
        `<path d="M${left} 538h${round(columnWidth)}" stroke="${GOLD}" stroke-opacity="0.6" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="0 7"/>`,
      ].join("");
    })
    .join("");

  return [
    `<defs>`,
    `<radialGradient id="felt" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(600 220) scale(760 470)">`,
    `<stop stop-color="#1f7a4d"/>`,
    `<stop offset="0.6" stop-color="#0d3b26"/>`,
    `<stop offset="1" stop-color="#06180f"/>`,
    `</radialGradient>`,
    `<linearGradient id="spot" x1="0" y1="0" x2="0" y2="1">`,
    `<stop stop-color="#fff0be" stop-opacity="0.13"/>`,
    `<stop offset="0.8" stop-color="#fff0be" stop-opacity="0"/>`,
    `</linearGradient>`,
    `<linearGradient id="steel" x1="0" y1="0" x2="0" y2="1">`,
    `<stop stop-color="#3a3a44"/>`,
    `<stop offset="1" stop-color="#0f0f14"/>`,
    `</linearGradient>`,
    `<linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">`,
    `<stop stop-color="#ffe7a0"/>`,
    `<stop offset="0.5" stop-color="${GOLD}"/>`,
    `<stop offset="1" stop-color="#b98524"/>`,
    `</linearGradient>`,
    `<filter id="lamp" x="-5%" y="-10%" width="110%" height="120%">`,
    `<feGaussianBlur stdDeviation="5" result="warm"/>`,
    `<feMerge>`,
    `<feMergeNode in="warm"/>`,
    `<feMergeNode in="SourceGraphic"/>`,
    `</feMerge>`,
    `</filter>`,
    `<filter id="tube" x="-20%" y="-80%" width="140%" height="260%">`,
    `<feGaussianBlur stdDeviation="12"/>`,
    `</filter>`,
    `<filter id="tubeNear" x="-20%" y="-80%" width="140%" height="260%">`,
    `<feGaussianBlur stdDeviation="4"/>`,
    `</filter>`,
    `<filter id="lift" x="-10%" y="-20%" width="120%" height="150%">`,
    `<feGaussianBlur stdDeviation="14"/>`,
    `</filter>`,
    `</defs>`,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#felt)"/>`,
    `<path d="M96 -40h70l330 720h-640Z" fill="url(#spot)"/>`,
    `<path d="M1034 -40h70l250 720h-640Z" fill="url(#spot)"/>`,
    ROULETTE,
    bulbs(26, "#ffcf5a", 19, 0, 0.2),
    bulbs(15, NEON, 15, 11.7, 0.22),
    bulbs(26, BULB, 9, 0, 1),
    bulbs(15, NEON, 7, 11.7, 1),
    vector(neon, { fill: NEON, filter: "url(#tube)" }),
    vector(neon, { fill: NEON, filter: "url(#tubeNear)" }),
    vector(neon, { fill: "#fff" }),
    label(
      fonts.uiBold,
      upper(content.brand),
      { x: CENTER, y: 156, size: 19, anchor: "middle", tracking: 0.18 },
      { fill: CREAM },
    ),
    `<rect x="${CABINET.left}" y="${CABINET.top + 14}" width="${CABINET.width}" height="${CABINET.height}" rx="28" fill="#000" fill-opacity="0.55" filter="url(#lift)"/>`,
    `<rect x="${CABINET.left}" y="${CABINET.top}" width="${CABINET.width}" height="${CABINET.height}" rx="28" fill="url(#rim)"/>`,
    `<rect x="${CABINET.left + 6}" y="${CABINET.top + 6}" width="${CABINET.width - 12}" height="${CABINET.height - 12}" rx="22" fill="#6b4d12"/>`,
    `<rect x="${CABINET.left + 11}" y="${CABINET.top + 11}" width="${CABINET.width - 22}" height="${CABINET.height - 22}" rx="17" fill="url(#steel)"/>`,
    `<g fill="${NEON}" filter="url(#lamp)">`,
    payLine(1),
    payLine(-1),
    `</g>`,
    vector(headlineData, {
      fill: "#000",
      "fill-opacity": 0.6,
      transform: "translate(0 4)",
    }),
    vector(headlineData, { fill: BULB }),
    content.owner
      ? label(
          fonts.forge,
          ownerLine(fonts.forge, content.owner, 38, 760, 0.02),
          { x: CENTER, y: 432, size: 38, anchor: "middle", tracking: 0.02 },
          { fill: CREAM },
        )
      : "",
    figures,
    label(
      fonts.uiBold,
      content.signOff,
      { x: FIGURES.left, y: 574, size: 19, tracking: 0.04 },
      { fill: CREAM, "fill-opacity": 0.85 },
    ),
  ].join("");
};
