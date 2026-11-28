import {
  wrappedTitleDefaultStyle,
  type WrappedTitle,
} from "@lootlog/domain/wrapped";
import type { WrappedStyle } from "@lootlog/schema/wrapped";
import type { UserWrappedPayload } from "#src/contracts/loots/wrapped-schemas";
import { cardCard } from "./card-styles/card-card.js";
import { casinoCard } from "./card-styles/casino-card.js";
import { circleCard } from "./card-styles/circle-card.js";
import { forgeCard } from "./card-styles/forge-card.js";
import { glassCard } from "./card-styles/glass-card.js";
import { itemCard } from "./card-styles/item-card.js";
import { posterCard } from "./card-styles/poster-card.js";
import { starsCard } from "./card-styles/stars-card.js";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  wrappedCardContent,
  type WrappedCardContent,
} from "./wrapped-card-content.js";
import {
  loadWrappedCardFonts,
  type WrappedCardFonts,
} from "./wrapped-card-fonts.js";

const CARD_STYLES: Record<
  WrappedStyle,
  (content: WrappedCardContent, fonts: WrappedCardFonts) => string
> = {
  forge: forgeCard,
  card: cardCard,
  poster: posterCard,
  item: itemCard,
  glass: glassCard,
  casino: casinoCard,
  stars: starsCard,
  circle: circleCard,
};

export interface WrappedCardSource {
  readonly payload: UserWrappedPayload;
  readonly title: WrappedTitle;
  readonly style: WrappedStyle | null;
}

export const renderWrappedCardSvg = async (source: WrappedCardSource) => {
  const draw =
    CARD_STYLES[source.style ?? wrappedTitleDefaultStyle(source.title)];

  return `<svg width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" xmlns="http://www.w3.org/2000/svg">${draw(
    wrappedCardContent(source.payload, source.title),
    await loadWrappedCardFonts(),
  )}</svg>`;
};
