import { useTranslation } from "react-i18next";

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
        title={t("wrapped.gameTitle.hint")}
        onClick={isBusy ? undefined : () => onChange(!isShown)}
      >
        {t(isShown ? "wrapped.gameTitle.hide" : "wrapped.gameTitle.show")}
      </button>
    </div>
  );
};
