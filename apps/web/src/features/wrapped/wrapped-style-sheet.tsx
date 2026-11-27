import { useTranslation } from "react-i18next";
import { WRAPPED_STYLES, type WrappedStyle } from "@lootlog/schema/wrapped";
import { WRAPPED_STYLE_SWATCH } from "./wrapped-styles";

export const WrappedStyleSheet = ({
  id,
  selected,
  onSelect,
}: {
  id: string;
  selected: WrappedStyle;
  onSelect: (style: WrappedStyle) => void;
}) => {
  const { t } = useTranslation();
  const titleId = `${id}-title`;

  return (
    <div id={id} className="sheet" role="dialog" aria-labelledby={titleId}>
      <p id={titleId}>{t("wrapped.sheet.title")}</p>
      <div>
        {WRAPPED_STYLES.map((style) => (
          <button
            key={style}
            type="button"
            autoFocus={selected === style}
            aria-pressed={selected === style}
            onClick={() => onSelect(style)}
          >
            <i style={{ background: WRAPPED_STYLE_SWATCH[style] }} />
            {t(`wrapped.styles.${style}`)}
          </button>
        ))}
      </div>
    </div>
  );
};
