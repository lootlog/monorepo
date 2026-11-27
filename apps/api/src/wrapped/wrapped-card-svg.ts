import type { WrappedStyle } from "@lootlog/schema/wrapped";
import {
  wrappedHeadlineFigures,
  type WrappedHeadlineFigure,
} from "@lootlog/schema/wrapped-headline";
import { upperFirst } from "es-toolkit";
import type { UserWrappedPayload } from "#src/contracts/loots/wrapped-schemas";
import {
  CARD_FONT_FAMILY,
  cardTextWidth,
  escapeSvgText,
  fitCardText,
} from "#src/shared/svg-card-text";

const CARD_WIDTH = 1200;

const CARD_HEIGHT = 630;

const CONTENT_LEFT = 80;

const CONTENT_WIDTH = CARD_WIDTH - 2 * CONTENT_LEFT;

const TILE_TOP = 336;

const TILE_HEIGHT = 196;

const TILE_GAP = 20;

const TILE_PADDING = 24;

const MAX_VALUE_FONT_SIZE = 56;

const CHARACTER_FONT_SIZE = 36;

const CHARACTER_MAX_WIDTH = 780;

const WORLD_MAX_WIDTH = 260;

const DEFAULT_STYLE: WrappedStyle = "card";

interface CardPalette {
  readonly defs: string;
  readonly backdrop: string;
  readonly accent: string;
  readonly text: string;
  readonly tileFill: string;
  readonly tileStroke: string;
  readonly tileLabel: string;
  readonly tileValue: string;
}

const full = (fill: string) =>
  `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${fill}"/>`;

const glow = (
  id: string,
  color: string,
  opacity: number,
  cx: number,
  cy: number,
  radius: number,
) =>
  `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${radius}"><stop stop-color="${color}" stop-opacity="${opacity}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

const dots = (
  points: ReadonlyArray<readonly [x: number, y: number, radius: number]>,
  fill: string,
  opacity: number,
) =>
  points
    .map(
      ([x, y, radius]) =>
        `<circle cx="${x}" cy="${y}" r="${radius}" fill="${fill}" fill-opacity="${opacity}"/>`,
    )
    .join("");

const PALETTES: Record<WrappedStyle, CardPalette> = {
  forge: {
    defs: `${glow("ember", "#ff5a1f", 0.55, 980, 700, 620)}${glow("flare", "#ffc04a", 0.35, 1080, 640, 300)}`,
    backdrop: `${full("#14100e")}${full("url(#ember)")}${full("url(#flare)")}${dots(
      [
        [912, 96, 4],
        [1008, 168, 3],
        [1096, 82, 5],
        [1140, 232, 3],
        [846, 208, 2],
        [1052, 286, 2],
      ],
      "#ffc04a",
      0.8,
    )}`,
    accent: "#ff5a1f",
    text: "#f4e9dc",
    tileFill: "rgba(20,16,14,0.62)",
    tileStroke: "rgba(255,90,31,0.45)",
    tileLabel: "#f4e9dc",
    tileValue: "#ffc04a",
  },
  card: {
    defs: `${glow("violet", "#3b1d6e", 0.95, 180, 60, 640)}${glow("teal", "#0c5a5a", 0.9, 1080, 600, 560)}`,
    backdrop: `${full("#120a22")}${full("url(#violet)")}${full("url(#teal)")}<rect x="28" y="28" width="1144" height="574" rx="28" fill="none" stroke="#ffffff" stroke-opacity="0.12"/>`,
    accent: "#ff5a36",
    text: "#ffffff",
    tileFill: "rgba(255,255,255,0.08)",
    tileStroke: "rgba(255,255,255,0.18)",
    tileLabel: "#ffffff",
    tileValue: "#ffffff",
  },
  poster: {
    defs: "",
    backdrop: `${full("#ffd23f")}<circle cx="1080" cy="70" r="210" fill="none" stroke="#16121c" stroke-width="26"/><circle cx="1080" cy="70" r="130" fill="#16121c"/><path d="M0 596h1200" stroke="#16121c" stroke-width="10"/>`,
    accent: "#16121c",
    text: "#16121c",
    tileFill: "#16121c",
    tileStroke: "#16121c",
    tileLabel: "#ffd23f",
    tileValue: "#ffd23f",
  },
  item: {
    defs: `${glow("moss", "#7cfc8a", 0.14, 1040, 120, 520)}`,
    backdrop: `${full("#0e1512")}${full("url(#moss)")}<rect x="24" y="24" width="1152" height="582" fill="none" stroke="#ff5a36" stroke-opacity="0.55" stroke-width="2"/><rect x="34" y="34" width="1132" height="562" fill="none" stroke="#d8e0d2" stroke-opacity="0.16"/><path d="M24 64V24h40M1136 24h40v40M1176 566v40h-40M64 606H24v-40" fill="none" stroke="#ff5a36" stroke-width="6"/>`,
    accent: "#ff5a36",
    text: "#d8e0d2",
    tileFill: "rgba(216,224,210,0.05)",
    tileStroke: "rgba(124,252,138,0.3)",
    tileLabel: "#d8e0d2",
    tileValue: "#7cfc8a",
  },
  glass: {
    defs: "",
    backdrop: `${full("#15101a")}<g stroke="#15101a" stroke-width="6" stroke-linejoin="round"><path d="M760 0h160l-60 150z" fill="#b3261e" fill-opacity="0.85"/><path d="M920 0h180l-110 190-130-40z" fill="#e0a526" fill-opacity="0.85"/><path d="M1100 0h100v170l-210 20z" fill="#1f6fb3" fill-opacity="0.85"/><path d="M1200 170v150l-140-30-70-100z" fill="#6b2fa3" fill-opacity="0.85"/><path d="M990 190l70 100-150-10-50-130z" fill="#12806b" fill-opacity="0.85"/><path d="M0 560l110 70H0z" fill="#1f6fb3" fill-opacity="0.7"/><path d="M110 630l90-46 70 46z" fill="#b3261e" fill-opacity="0.7"/><path d="M1200 560v70h-120z" fill="#e0a526" fill-opacity="0.7"/></g>`,
    accent: "#e0a526",
    text: "#fff6dc",
    tileFill: "rgba(255,246,220,0.07)",
    tileStroke: "rgba(255,246,220,0.22)",
    tileLabel: "#fff6dc",
    tileValue: "#fff6dc",
  },
  casino: {
    defs: `<linearGradient id="felt" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${CARD_WIDTH}" y2="${CARD_HEIGHT}"><stop stop-color="#0d3b26"/><stop offset="1" stop-color="#1f7a4d"/></linearGradient>`,
    backdrop: `${full("url(#felt)")}<rect x="16" y="16" width="1168" height="598" rx="30" fill="none" stroke="#e9b949" stroke-opacity="0.35" stroke-width="2"/><rect x="34" y="34" width="1132" height="562" rx="22" fill="none" stroke="#e9b949" stroke-width="12" stroke-linecap="round" stroke-dasharray="0 30"/><path d="M1020 96l34 52-34 52-34-52z" fill="#ff3d7f" fill-opacity="0.9"/><circle cx="1096" cy="148" r="30" fill="none" stroke="#e9b949" stroke-width="8"/>`,
    accent: "#ff3d7f",
    text: "#f6e7c8",
    tileFill: "rgba(13,59,38,0.6)",
    tileStroke: "rgba(233,185,73,0.55)",
    tileLabel: "#f6e7c8",
    tileValue: "#e9b949",
  },
  stars: {
    defs: `${glow("auroraGreen", "#1fe0a8", 0.4, 260, 660, 520)}${glow("auroraBlue", "#6a5cff", 0.45, 700, 720, 560)}${glow("auroraPink", "#ff5fb0", 0.35, 1120, 640, 460)}`,
    backdrop: `${full("#050814")}${full("url(#auroraGreen)")}${full("url(#auroraBlue)")}${full("url(#auroraPink)")}${dots(
      [
        [742, 64, 2],
        [828, 148, 3],
        [906, 58, 2],
        [968, 212, 2],
        [1034, 96, 4],
        [1102, 176, 2],
        [1150, 60, 3],
        [1128, 268, 2],
        [876, 262, 2],
        [640, 118, 2],
        [1010, 300, 3],
      ],
      "#e8ecff",
      0.9,
    )}`,
    accent: "#1fe0a8",
    text: "#e8ecff",
    tileFill: "rgba(5,8,20,0.55)",
    tileStroke: "rgba(232,236,255,0.22)",
    tileLabel: "#e8ecff",
    tileValue: "#e8ecff",
  },
  circle: {
    defs: `${glow("halo", "#2a1458", 1, 1010, 150, 620)}`,
    backdrop: `${full("#0a0714")}${full("url(#halo)")}<g fill="none" stroke-linecap="round"><circle cx="1010" cy="150" r="96" stroke="#6ef3ff" stroke-width="6" stroke-dasharray="380 224"/><circle cx="1010" cy="150" r="150" stroke="#b06bff" stroke-width="4" stroke-dasharray="520 422" transform="rotate(140 1010 150)"/><circle cx="1010" cy="150" r="210" stroke="#6ef3ff" stroke-opacity="0.55" stroke-width="3" stroke-dasharray="300 1020" transform="rotate(60 1010 150)"/><circle cx="1010" cy="150" r="270" stroke="#b06bff" stroke-opacity="0.4" stroke-width="2" stroke-dasharray="460 1236" transform="rotate(200 1010 150)"/></g><circle cx="1010" cy="150" r="14" fill="#6ef3ff"/>`,
    accent: "#6ef3ff",
    text: "#e9e4ff",
    tileFill: "rgba(10,7,20,0.6)",
    tileStroke: "rgba(176,107,255,0.45)",
    tileLabel: "#e9e4ff",
    tileValue: "#e9e4ff",
  },
};

const valueFontSize = (value: string, tileWidth: number) =>
  Math.min(
    MAX_VALUE_FONT_SIZE,
    Math.floor((tileWidth - 2 * TILE_PADDING) / cardTextWidth(value, 1)),
  );

const figureTile = (
  figure: WrappedHeadlineFigure,
  x: number,
  tileWidth: number,
  valueSize: number,
  palette: CardPalette,
) => {
  const textX = x + TILE_PADDING;

  return `<rect x="${x}" y="${TILE_TOP}" width="${tileWidth}" height="${TILE_HEIGHT}" rx="22" fill="${palette.tileFill}" stroke="${palette.tileStroke}" stroke-width="2"/><text x="${textX}" y="${TILE_TOP + 56}" font-family="${CARD_FONT_FAMILY}" font-size="20" font-weight="700" letter-spacing="3" fill="${palette.tileLabel}" fill-opacity="0.72">${escapeSvgText(figure.label.toLocaleUpperCase("pl-PL"))}</text><text x="${textX}" y="${TILE_TOP + 142}" font-family="${CARD_FONT_FAMILY}" font-size="${valueSize}" font-weight="800" fill="${palette.tileValue}">${escapeSvgText(figure.value)}</text>`;
};

const characterLine = (character: UserWrappedPayload["character"]) => {
  if (!character) return "Podsumowanie roku";

  const world = ` · ${fitCardText(upperFirst(character.world), CHARACTER_FONT_SIZE, WORLD_MAX_WIDTH)}`;

  const name = fitCardText(
    character.name,
    CHARACTER_FONT_SIZE,
    CHARACTER_MAX_WIDTH - cardTextWidth(world, CHARACTER_FONT_SIZE),
  );

  return `${name}${world}`;
};

export const renderWrappedCardSvg = (
  payload: UserWrappedPayload,
  style: WrappedStyle | null,
) => {
  const palette = PALETTES[style ?? DEFAULT_STYLE];
  const figures = wrappedHeadlineFigures(payload);

  const tileWidth =
    (CONTENT_WIDTH - (figures.length - 1) * TILE_GAP) / figures.length;

  const valueSize = Math.min(
    ...figures.map((figure) => valueFontSize(figure.value, tileWidth)),
  );

  return `<svg width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" xmlns="http://www.w3.org/2000/svg"><defs>${palette.defs}</defs>${palette.backdrop}<text x="${CONTENT_LEFT}" y="112" font-family="${CARD_FONT_FAMILY}" font-size="22" font-weight="700" letter-spacing="6" fill="${palette.accent}">LOOTLOG.PL</text><text x="${CONTENT_LEFT}" y="192" font-family="${CARD_FONT_FAMILY}" font-size="60" font-weight="800" fill="${palette.text}">Lootlog Wrapped ${payload.year}</text><text x="${CONTENT_LEFT}" y="262" font-family="${CARD_FONT_FAMILY}" font-size="${CHARACTER_FONT_SIZE}" font-weight="700" fill="${palette.text}" fill-opacity="0.82">${escapeSvgText(characterLine(payload.character))}</text>${figures.map((figure, index) => figureTile(figure, CONTENT_LEFT + index * (tileWidth + TILE_GAP), tileWidth, valueSize, palette)).join("")}</svg>`;
};
