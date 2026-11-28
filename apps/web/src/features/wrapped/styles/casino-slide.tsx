import { WrappedNumber } from "../wrapped-number";
import { WrappedSlideBody } from "../wrapped-slide-body";
import { slideDensity } from "../wrapped-slide";
import { CasinoReels } from "./casino-reels";
import type { StyleSlideProps } from "./style-slide";

export const CasinoSlide = ({ slide, finale }: StyleSlideProps) => (
  <section className={`s f${slideDensity(slide)}`}>
    <i className="spot s1" />
    <i className="spot s2" />
    <i className="wheel" />
    <i className="bulbs" />
    <h2 className="neon">{slide.title}</h2>
    <p className="kicker">{slide.kicker}</p>
    <div className={slide.headline.isTitle ? "cab titled" : "cab"}>
      {slide.headline.isTitle ? (
        <WrappedNumber headline={slide.headline} />
      ) : (
        <CasinoReels headline={slide.headline} />
      )}
    </div>
    <p className="unit">{slide.unit}</p>
    <WrappedSlideBody slide={slide} finale={finale} />
    <p className="roast">{slide.roast}</p>
  </section>
);
