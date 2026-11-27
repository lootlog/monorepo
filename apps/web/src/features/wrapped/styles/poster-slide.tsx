import { useTranslation } from "react-i18next";
import { WrappedSlideBody } from "../wrapped-slide-body";
import { slideDensity } from "../wrapped-slides";
import { posterColors } from "../wrapped-styles";
import { PosterHeadline } from "./poster-headline";
import type { CssVariables, StyleSlideProps } from "./style-slide";

export const PosterSlide = ({
  slide,
  index,
  year,
  finale,
}: StyleSlideProps) => {
  const { t } = useTranslation();
  const colors = posterColors(index);

  const palette: CssVariables = {
    "--bg": colors.background,
    "--fg": colors.foreground,
  };

  return (
    <section className={`s c${slideDensity(slide)}`} style={palette}>
      <i className="shape sh1" />
      <i className="shape sh2" />
      <i className="shape sh3" />
      <div className="marq" aria-hidden="true">
        <span>{`${slide.word} `.repeat(16)}</span>
      </div>
      <h2 className="sr">{slide.title}</h2>
      <div className="sticker">{slide.roast}</div>
      <p className="kicker">{slide.kicker}</p>
      <PosterHeadline headline={slide.headline} />
      <p className="unit">{slide.unit}</p>
      <WrappedSlideBody slide={slide} finale={finale} />
      <div className="band" aria-hidden="true">
        <span>
          {t("wrapped.band", { year, title: slide.title }).repeat(10)}
        </span>
      </div>
    </section>
  );
};
