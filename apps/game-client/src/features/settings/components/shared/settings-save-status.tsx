import { useSettingsSaveStatusStore } from "@/lib/settings-persistence/settings-save-status.store";
import {
  useLocalSaveFailed,
  retryLocalSaves,
} from "@/store/changed-only-storage";
import { Button } from "@/components/ui/button";
import { SETTINGS_SAVE_ICON_ENTER_CLASS_NAME } from "@/features/settings/components/shared/settings-save-badge";
import { cn } from "cn";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { useEffect, useState, type FC } from "react";
import { getFixedT } from "@/i18n/translation";

const t = getFixedT("settings");

const SAVED_VISIBLE_MS = 1500;

const LABEL_ENTER_CLASS_NAME = "ll:animate-in ll:fade-in-0 ll:duration-150";

const useSaveFeedback = () => {
  const serverStatus = useSettingsSaveStatusStore((state) => state.status);
  const localFailed = useLocalSaveFailed();
  const showLocalFailure = localFailed && serverStatus !== "error";
  const status = showLocalFailure ? "error" : serverStatus;
  const savedAt = useSettingsSaveStatusStore((state) => state.savedAt);
  const retryServer = useSettingsSaveStatusStore((state) => state.retry);
  const retry = showLocalFailure ? retryLocalSaves : retryServer;

  return { status, savedAt, retry, showLocalFailure };
};

export const SettingsSaveStatus: FC = () => {
  const { status, savedAt, retry, showLocalFailure } = useSaveFeedback();
  const [hiddenSavedAt, setHiddenSavedAt] = useState<number | null>(null);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- timer that hides the saved status
  useEffect(() => {
    if (status !== "saved" || savedAt === null) return;

    const timeoutId = window.setTimeout(
      () => setHiddenSavedAt(savedAt),
      SAVED_VISIBLE_MS,
    );

    return () => window.clearTimeout(timeoutId);
  }, [savedAt, status]);

  const visible =
    status === "saving" ||
    status === "error" ||
    (status === "saved" && savedAt !== null && savedAt !== hiddenSavedAt);

  return (
    <div
      role="status"
      aria-live="polite"
      data-ll-draggable="false"
      className="ll:flex ll:h-5 ll:items-center ll:gap-1 ll:text-xs ll:leading-none"
    >
      {visible ? (
        <>
          <span key={status} className={SETTINGS_SAVE_ICON_ENTER_CLASS_NAME}>
            {status === "error" ? (
              <AlertCircle
                className="ll:size-3.5 ll:text-destructive"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            ) : status === "saving" ? (
              <Loader2
                className="ll:size-3.5 ll:animate-spin ll:text-muted-foreground"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            ) : (
              <Check
                className="ll:size-3.5 ll:text-success"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            )}
          </span>
          <span
            key={`${status}-label`}
            className={cn(
              LABEL_ENTER_CLASS_NAME,
              status === "error"
                ? "ll:text-destructive"
                : "ll:text-muted-foreground",
            )}
          >
            {showLocalFailure
              ? t("saveStatus.localError")
              : t(`saveStatus.${status}`)}
          </span>
          {status === "error" && retry ? (
            <Button
              variant="link"
              size="xs"
              onClick={retry}
              className="ll:h-4 ll:px-1 ll:font-semibold"
            >
              {t("saveStatus.retry")}
            </Button>
          ) : null}
        </>
      ) : null}
    </div>
  );
};
