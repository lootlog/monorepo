import { useLocalStorage } from "@lootlog/ui/hooks/use-local-storage";
import { Schema } from "effect";
import { Download, X } from "lucide-react";
import { Notice } from "@/components/notice";
import { LINK_CLASS_NAME } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { getFixedT } from "@/i18n/translation";
import { isExtensionClient } from "@/lib/game-client-platform";
import { storageKey } from "@/lib/storage-key";
import { USERSCRIPT_UPDATE_URL } from "@/lib/userscript-update";

const t = getFixedT();

const DISMISSED_KEY = storageKey("ll:userscript-preload-dismissed");

export const UserscriptUpdateNotice = ({
  dismissible = false,
}: {
  dismissible?: boolean;
}) => {
  const [dismissed, setDismissed] = useLocalStorage(
    DISMISSED_KEY,
    false,
    Schema.Boolean,
  );

  if (
    !USERSCRIPT_UPDATE_URL ||
    isExtensionClient() ||
    (dismissible && dismissed)
  )
    return null;

  return (
    <Notice
      layout={dismissible ? "strip" : "inline"}
      tone="warning"
      icon=<Download />
      className="ll:shrink-0 ll:items-start"
    >
      <span className="ll:min-w-0 ll:flex-1">
        <strong className="ll:block ll:font-semibold ll:text-warning">
          {t("settings.information.userscriptUpdateTitle")}
        </strong>
        <span className="ll:block">
          {t("settings.information.userscriptUpdateHint")}
        </span>
        <a
          href={USERSCRIPT_UPDATE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={LINK_CLASS_NAME}
        >
          {t("settings.information.updateUserscript")}
        </a>{" "}
        {t("settings.information.userscriptUpdateReload")}
      </span>
      {dismissible && (
        <IconButton
          label={t("common:runtimeNotice.dismiss")}
          onClick={() => setDismissed(true)}
        >
          <X aria-hidden />
        </IconButton>
      )}
    </Notice>
  );
};
