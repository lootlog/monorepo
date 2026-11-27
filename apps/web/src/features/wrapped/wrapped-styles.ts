import type { WrappedArchetype } from "@lootlog/domain/wrapped";
import type { WrappedStyle } from "@lootlog/schema/wrapped";

export const WRAPPED_STYLE_SWATCH: Record<WrappedStyle, string> = {
  forge:
    "radial-gradient(120% 60% at 50% 110%,#ff5a1f,#8a1d08 35%,#14100e 70%)",
  card: "linear-gradient(125deg,#3b1d6e,#ff7ad9 40%,#7afcff 55%,#fff59e 70%,#0c5a5a)",
  poster: "linear-gradient(#ffd23f 50%,#ff4b2b 50% 75%,#2b3cff 75%)",
  item: "linear-gradient(90deg,transparent 42%,#ff5a36 42% 58%,transparent 58%),#0e1512",
  glass:
    "conic-gradient(from 20deg at 40% 45%,#b3261e,#e0a526,#1f6fb3,#6b2fa3,#12806b,#b3261e)",
  casino:
    "radial-gradient(circle,#ffe9a8 16%,transparent 18%) 0 0/25% 17%,radial-gradient(110% 70% at 50% 35%,#1f7a4d,#0d3b26 70%)",
  stars:
    "radial-gradient(70% 50% at 20% 15%,#1fe0a8,transparent),radial-gradient(70% 50% at 80% 90%,#ff5fb0,transparent),radial-gradient(80% 60% at 70% 40%,#6a5cff,transparent),#050814",
  circle:
    "radial-gradient(circle,transparent 0 24%,#6ef3ff 24% 27%,transparent 27% 38%,#b06bff 38% 41%,transparent 41% 52%,#6ef3ff 52% 54%,transparent 54%),radial-gradient(circle,#2a1458,#0a0714 75%)",
};

export const WRAPPED_ARCHETYPE_STYLE: Record<WrappedArchetype, WrappedStyle> = {
  legendMagnet: "forge",
  unlucky: "casino",
  pvpTerror: "poster",
  nightHunter: "stars",
  partySoul: "glass",
  workhorse: "item",
  collector: "card",
  wanderer: "circle",
};

const POSTER_PALETTE = [
  ["#ff4b2b", "#16121c"],
  ["#ffd23f", "#16121c"],
  ["#2b3cff", "#ffffff"],
  ["#ff8fd0", "#16121c"],
  ["#16121c", "#ffd23f"],
  ["#19c37d", "#16121c"],
  ["#ffffff", "#2b3cff"],
  ["#ffd23f", "#16121c"],
  ["#ff4b2b", "#ffffff"],
] as const;

export const posterColors = (index: number) => {
  const [background, foreground] =
    POSTER_PALETTE[index % POSTER_PALETTE.length] ?? POSTER_PALETTE[0];

  return { background, foreground };
};
