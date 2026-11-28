import { useTranslation } from "react-i18next";

const HINT_ID = "wrapped-game-title-hint";

export const WrappedGameTitleToggle = ({
  isShown,
  isBusy,
  onChange,
}: {
  isShown: boolean;
  isBusy: boolean;
  onChange: (shown: boolean) => void;
}) => {
  const { t } = useTranslation();

  return (
    <div className="btns">
      <button
        type="button"
        className="btn alt sm"
        aria-pressed={isShown}
        aria-disabled={isBusy}
        aria-describedby={HINT_ID}
        onClick={isBusy ? undefined : () => onChange(!isShown)}
      >
        {t(isShown ? "wrapped.gameTitle.hide" : "wrapped.gameTitle.show")}
      </button>
      <p id={HINT_ID} className="hint">
        {t("wrapped.gameTitle.hint")}
      </p>
    </div>
  );
};
