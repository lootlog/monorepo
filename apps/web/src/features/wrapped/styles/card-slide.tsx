import { useTranslation } from "react-i18next";
import { WrappedNumber } from "../wrapped-number";
import { WrappedSlideBody } from "../wrapped-slide-body";
import { slideDensity } from "../wrapped-slides";
import type { StyleSlideProps } from "./style-slide";

export const CardSlide = ({
  slide,
  index,
  total,
  year,
  finale,
}: StyleSlideProps) => {
  const { t } = useTranslation();

  return (
    <section className={`s b${slideDensity(slide)}`}>
      <div className="tilt">
        <div className="flip">
          <article className={`card r-${slide.rarity}`}>
            <header>
              <h2>{slide.title}</h2>
              <span className="gem" />
            </header>
            <div className="art">
              <p className="kicker">{slide.kicker}</p>
              <WrappedNumber headline={slide.headline} />
              <p className="unit">{slide.unit}</p>
            </div>
            <div className="box">
              <WrappedSlideBody slide={slide} finale={finale} />
              <p className="roast">{slide.roast}</p>
            </div>
            <footer>
              <span>{t("wrapped.brand", { year })}</span>
              <span>
                {t("wrapped.card.count", { current: index + 1, total })}
              </span>
            </footer>
            <i className="foil" />
          </article>
          <div className="back" aria-hidden="true">
            {t("wrapped.card.backFirst")}
            <br />
            {t("wrapped.card.backSecond")}
          </div>
        </div>
      </div>
    </section>
  );
};
