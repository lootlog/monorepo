import { useTranslation } from "react-i18next";
import { WrappedNumber } from "../wrapped-number";
import { WrappedSlideBody } from "../wrapped-slide-body";
import { slideDensity } from "../wrapped-slide";
import type { CssVariables, StyleSlideProps } from "./style-slide";

const experience = (index: number, total: number) =>
  Math.round((Math.max(0, index) / Math.max(1, total - 1)) * 100);

export const ItemSlide = ({
  slide,
  index,
  total,
  year,
  finale,
}: StyleSlideProps) => {
  const { t } = useTranslation();
  const percent = experience(index, total);

  const progress: CssVariables = {
    "--from": `${experience(index - 1, total)}%`,
    "--to": `${percent}%`,
  };

  return (
    <section className={`s d r-${slide.rarity}${slideDensity(slide)}`}>
      <i className="beam" />
      <p className="kicker">{slide.kicker}</p>
      <div className="slotbox">
        <i className="item" />
      </div>
      <div className="tip">
        <h2>{slide.title}</h2>
        <p className="rar">
          {t("wrapped.item.rarity", {
            rarity: t(`wrapped.rarity.${slide.rarity}`),
          })}
        </p>
        <WrappedNumber headline={slide.headline} />
        <p className="unit">{slide.unit}</p>
        <WrappedSlideBody slide={slide} finale={finale} />
        <p className="roast">
          {t("wrapped.item.roast", { roast: slide.roast })}
        </p>
        <p className="bound">{t("wrapped.item.bound")}</p>
      </div>
      <div className="xp">
        <span>{t("wrapped.item.year", { year })}</span>
        <span>{t("wrapped.item.experience", { percent })}</span>
        <i>
          <b style={progress} />
        </i>
      </div>
    </section>
  );
};
