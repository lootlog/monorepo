import {
  CARD_HEIGHT,
  CARD_WIDTH,
  fitHeadline,
  headlineOutline,
  label,
  ownerLine,
  round,
  vector,
  type HeadlineBox,
  type WrappedCardContent,
} from "../wrapped-card-content.js";
import type { WrappedCardFonts } from "../wrapped-card-fonts.js";

const PLUM = "#1a1024";

const PAPER = "#efe9ff";

const FRAME = { left: 96, top: 52, width: 1008, height: 526, radius: 30 };

const ART = { left: 116, top: 122, width: 618, height: 398 };

const BOX = { left: 750, top: 122, width: 334, height: 398 };

const ART_CENTER = ART.left + ART.width / 2;

const ART_MIDDLE = ART.top + ART.height / 2;

const BOX_PADDING = 28;

const ROW_HEIGHT = 86;

const HEADLINE: HeadlineBox = {
  width: ART.width - 76,
  height: 200,
  maxSize: 150,
  leading: 1.02,
  tracking: -0.01,
};

const frame = (inset: number, attributes: string) =>
  [
    `<rect x="${FRAME.left + inset}" y="${FRAME.top + inset}" width="${FRAME.width - 2 * inset}" height="${FRAME.height - 2 * inset}" rx="${FRAME.radius - inset}" ${attributes}/>`,
  ].join("");

export const cardCard = (
  content: WrappedCardContent,
  fonts: WrappedCardFonts,
) => {
  const headline = fitHeadline(fonts.serifBlack, content.title, HEADLINE);

  const rowsTop = round(
    BOX.top + (BOX.height - content.figures.length * ROW_HEIGHT) / 2,
  );

  const rows = content.figures
    .map((figure, index) => {
      const top = rowsTop + index * ROW_HEIGHT;

      return `${
        index > 0
          ? `<rect x="${BOX.left + BOX_PADDING}" y="${top}" width="${BOX.width - 2 * BOX_PADDING}" height="1" fill="${PLUM}" fill-opacity="0.22"/>`
          : ""
      }${label(
        fonts.uiBold,
        figure.label,
        { x: BOX.left + BOX_PADDING, y: top + 52, size: 22 },
        { fill: PLUM, "fill-opacity": 0.8 },
      )}${label(
        fonts.uiBold,
        figure.value,
        {
          x: BOX.left + BOX.width - BOX_PADDING,
          y: top + 55,
          size: 36,
          anchor: "end",
        },
        { fill: PLUM },
      )}`;
    })
    .join("");

  const gemX = FRAME.left + FRAME.width - 44;

  return [
    `<defs>`,
    `<radialGradient id="violet" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(180 50) scale(820 420)">`,
    `<stop stop-color="#3b1d6e"/>`,
    `<stop offset="1" stop-color="#3b1d6e" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<radialGradient id="teal" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(1104 592) scale(760 400)">`,
    `<stop stop-color="#0c5a5a"/>`,
    `<stop offset="1" stop-color="#0c5a5a" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<linearGradient id="rarity" x1="0.15" y1="0" x2="0.85" y2="1">`,
    `<stop stop-color="#ff5a36"/>`,
    `<stop offset="1" stop-color="#8a2f1c"/>`,
    `</linearGradient>`,
    `<radialGradient id="art" cx="0.5" cy="0.2" r="0.9">`,
    `<stop stop-color="#3b2676"/>`,
    `<stop offset="1" stop-color="#120a26"/>`,
    `</radialGradient>`,
    `<linearGradient id="holo" x1="0.1" y1="0" x2="0.9" y2="1">`,
    `<stop offset="0.2" stop-color="#fff"/>`,
    `<stop offset="0.38" stop-color="#ffd6f5"/>`,
    `<stop offset="0.5" stop-color="#b8fbff"/>`,
    `<stop offset="0.62" stop-color="#fff7b0"/>`,
    `<stop offset="0.8" stop-color="#fff"/>`,
    `</linearGradient>`,
    `<linearGradient id="foil" gradientUnits="userSpaceOnUse" x1="${FRAME.left}" y1="${FRAME.top}" x2="${FRAME.left + FRAME.width}" y2="${FRAME.top + FRAME.height}">`,
    `<stop offset="0.36" stop-color="#ff7ad9" stop-opacity="0"/>`,
    `<stop offset="0.44" stop-color="#ff7ad9" stop-opacity="0.2"/>`,
    `<stop offset="0.49" stop-color="#7afcff" stop-opacity="0.22"/>`,
    `<stop offset="0.54" stop-color="#fff59e" stop-opacity="0.22"/>`,
    `<stop offset="0.59" stop-color="#7aa2ff" stop-opacity="0.2"/>`,
    `<stop offset="0.67" stop-color="#7aa2ff" stop-opacity="0"/>`,
    `</linearGradient>`,
    `<filter id="drop" x="-10%" y="-10%" width="120%" height="130%">`,
    `<feGaussianBlur stdDeviation="22"/>`,
    `</filter>`,
    `<filter id="gleam" x="-10%" y="-30%" width="120%" height="160%">`,
    `<feGaussianBlur stdDeviation="14"/>`,
    `</filter>`,
    `</defs>`,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="#120a22"/>`,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#violet)"/>`,
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#teal)"/>`,
    `<g transform="rotate(-3.2 600 315)">`,
    frame(
      0,
      'fill="#2a1752" stroke="#d9c9ff" stroke-opacity="0.3" stroke-width="2"',
    ),
    `</g>`,
    frame(
      0,
      'fill="#000" fill-opacity="0.6" filter="url(#drop)" transform="translate(0 16)"',
    ),
    frame(0, 'fill="url(#rarity)"'),
    label(
      fonts.serif,
      content.titleLabel,
      { x: FRAME.left + 34, y: FRAME.top + 50, size: 36 },
      { fill: PLUM },
    ),
    `<g transform="translate(${gemX} ${FRAME.top + 37}) rotate(45)">`,
    `<rect x="-13" y="-13" width="26" height="26" fill="${PLUM}"/>`,
    `<rect x="-10.5" y="-10.5" width="21" height="21" fill="none" stroke="#fff" stroke-opacity="0.6" stroke-width="5"/>`,
    `</g>`,
    `<rect x="${ART.left}" y="${ART.top}" width="${ART.width}" height="${ART.height}" rx="18" fill="url(#art)"/>`,
    `<rect x="${BOX.left}" y="${BOX.top}" width="${BOX.width}" height="${BOX.height}" rx="18" fill="${PAPER}"/>`,
    content.owner
      ? label(
          fonts.ui,
          ownerLine(fonts.ui, content.owner, 23, ART.width - 80),
          { x: ART_CENTER, y: ART.top + 58, size: 23, anchor: "middle" },
          { fill: "#fff", "fill-opacity": 0.86 },
        )
      : "",
    (() => {
      const data = headlineOutline(fonts.serifBlack, headline, HEADLINE, {
        x: ART_CENTER,
        middle: ART_MIDDLE + 6,
        anchor: "middle",
      });

      return `${vector(data, { fill: "#b8a3ff", "fill-opacity": 0.5, filter: "url(#gleam)" })}${vector(data, { fill: "url(#holo)" })}`;
    })(),
    `<g fill="#fff" fill-opacity="0.5" transform="translate(${ART_CENTER} ${ART.top + ART.height - 44})">`,
    `<path d="M0 -7L7 0L0 7L-7 0Z"/>`,
    `<path d="M-28 -4L-24 0L-28 4L-32 0Z"/>`,
    `<path d="M28 -4L32 0L28 4L24 0Z"/>`,
    `</g>`,
    rows,
    label(
      fonts.uiBold,
      content.brand,
      { x: FRAME.left + 34, y: FRAME.top + FRAME.height - 22, size: 19 },
      { fill: "#fff3ea" },
    ),
    label(
      fonts.uiBold,
      content.signOff,
      {
        x: FRAME.left + FRAME.width - 34,
        y: FRAME.top + FRAME.height - 22,
        size: 19,
        anchor: "end",
      },
      { fill: "#fff3ea" },
    ),
    frame(0, 'fill="url(#foil)"'),
    frame(
      1.5,
      'fill="none" stroke="#fff" stroke-opacity="0.4" stroke-width="3"',
    ),
  ].join("");
};
