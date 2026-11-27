import { WrappedNumber } from "../wrapped-number";
import { WrappedSlideBody } from "../wrapped-slide-body";
import { slideDensity } from "../wrapped-slides";
import type { StyleSlideProps } from "./style-slide";

export const ForgeSlide = ({ slide, finale }: StyleSlideProps) => (
  <section className={`s a${slideDensity(slide)}`}>
    <h2 className="sr">{slide.title}</h2>
    <p className="kicker">{slide.kicker}</p>
    <WrappedNumber headline={slide.headline} />
    <p className="unit">{slide.unit}</p>
    <WrappedSlideBody slide={slide} finale={finale} />
    <p className="roast">{slide.roast}</p>
  </section>
);
