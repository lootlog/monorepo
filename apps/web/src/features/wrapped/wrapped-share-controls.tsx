import { useClipboardCopy } from "@lootlog/ui/hooks/use-clipboard-copy";
import { useTranslation } from "react-i18next";
import { API_URL } from "@/config/api";
import { ROUTES } from "@/config/routes";

const COPY_LABEL = {
  idle: "wrapped.share.copy",
  copying: "wrapped.share.copy",
  copied: "wrapped.share.copied",
  failed: "wrapped.share.copyFailed",
} as const;

export const WrappedShareControls = ({
  shareToken,
  isBusy,
  onShare,
  onUnshare,
}: {
  shareToken: string | null;
  isBusy: boolean;
  onShare: () => void;
  onUnshare: () => void;
}) => {
  const { t } = useTranslation();
  const clipboard = useClipboardCopy();

  if (shareToken === null) {
    return (
      <div className="btns">
        <button
          type="button"
          className="btn"
          aria-disabled={isBusy}
          onClick={isBusy ? undefined : onShare}
        >
          {t(isBusy ? "wrapped.share.sharing" : "wrapped.share.share")}
        </button>
      </div>
    );
  }

  const link = `${window.location.origin}${ROUTES.public.wrapped(shareToken)}`;

  return (
    <div className="btns">
      <a
        className="url"
        href={link}
        target="_blank"
        rel="noreferrer"
        aria-label={t("wrapped.share.linkLabel")}
      >
        {link.replace(/^https?:\/\//, "")}
      </a>
      <button
        type="button"
        className="btn sm"
        onClick={() => void clipboard.copy(link)}
      >
        <span aria-live="polite">{t(COPY_LABEL[clipboard.state])}</span>
      </button>
      <a
        className="btn alt sm"
        href={`${API_URL}/public/wrapped/${shareToken}/card.png`}
        target="_blank"
        rel="noreferrer"
      >
        {t("wrapped.share.card")}
      </a>
      <button
        type="button"
        className="btn alt sm"
        aria-disabled={isBusy}
        onClick={isBusy ? undefined : onUnshare}
      >
        {t("wrapped.share.disable")}
      </button>
    </div>
  );
};
