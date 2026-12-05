import { WRAPPED_STYLES, type WrappedStyle } from "@lootlog/schema/wrapped";
import { useTranslation } from "react-i18next";
import { WRAPPED_STYLE_SWATCH } from "./wrapped-styles";

export const WrappedCardStylePicker = ({
  selected,
  onSelect,
}: {
  selected: WrappedStyle;
  onSelect: (style: WrappedStyle) => void;
}) => {
  const { t } = useTranslation();

  return (
    <fieldset className="swatches">
      <legend>
        {t("wrapped.share.cardStyle", {
          style: t(`wrapped.styles.${selected}`),
        })}
      </legend>
      <div>
        {WRAPPED_STYLES.map((style) => (
          <button
            key={style}
            type="button"
            aria-label={t(`wrapped.styles.${style}`)}
            aria-pressed={selected === style}
            onClick={() => onSelect(style)}
          >
            <i style={{ background: WRAPPED_STYLE_SWATCH[style] }} />
          </button>
        ))}
      </div>
    </fieldset>
  );
};
