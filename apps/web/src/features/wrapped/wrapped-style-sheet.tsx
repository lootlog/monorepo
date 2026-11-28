import type { KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { WRAPPED_STYLES, type WrappedStyle } from "@lootlog/schema/wrapped";
import { WRAPPED_STYLE_SWATCH } from "./wrapped-styles";

const keepFocusInside = (event: KeyboardEvent<HTMLDivElement>) => {
  if (event.key !== "Tab") return;

  const buttons = event.currentTarget.querySelectorAll("button");
  const first = buttons[0];
  const last = buttons[buttons.length - 1];

  if (document.activeElement !== (event.shiftKey ? first : last)) return;

  event.preventDefault();
  (event.shiftKey ? last : first)?.focus();
};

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
    <div
      id={id}
      className="sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onKeyDown={keepFocusInside}
    >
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
