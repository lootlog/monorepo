import type { ComponentType } from "react";
import type { WrappedStyle } from "@lootlog/schema/wrapped";
import { CardSlide } from "./card-slide";
import { CasinoSlide } from "./casino-slide";
import { CircleSlide } from "./circle-slide";
import { ForgeSlide } from "./forge-slide";
import { GlassSlide } from "./glass-slide";
import { ItemSlide } from "./item-slide";
import { PosterSlide } from "./poster-slide";
import { StarsSlide } from "./stars-slide";
import type { StyleSlideProps } from "./style-slide";

export const STYLE_SLIDES: Record<
  WrappedStyle,
  ComponentType<StyleSlideProps>
> = {
  forge: ForgeSlide,
  card: CardSlide,
  poster: PosterSlide,
  item: ItemSlide,
  glass: GlassSlide,
  casino: CasinoSlide,
  stars: StarsSlide,
  circle: CircleSlide,
};
