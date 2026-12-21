import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { once } from "es-toolkit";
import type { FC } from "react";
import { useTranslation } from "@/i18n/translation";
import { SettingsRow } from "@/features/settings/components/shared/settings-row";

const getCapturedAtFormatter = once(
  () =>
    // oxlint-disable-next-line react-doctor/js-hoist-intl -- once() builds this formatter a single time, on first use, to keep it off the game load path
    new Intl.DateTimeFormat(PRODUCT_LOCALE, {
      dateStyle: "short",
      timeStyle: "short",
    }),
);

type WikiCaptureRowProps = {
  label: string;
  capturedAt: number | undefined;
  missingInstruction: string;
};

export const WikiCaptureRow: FC<WikiCaptureRowProps> = ({
  label,
  capturedAt,
  missingInstruction,
}) => {
  const { t } = useTranslation();

  return (
    <SettingsRow
      label={label}
      description={capturedAt === undefined ? missingInstruction : undefined}
    >
      <span className="ll:text-xs ll:tabular-nums ll:text-muted-foreground">
        {capturedAt === undefined
          ? t("settings.wiki.characterExport.missing")
          : t("settings.wiki.characterExport.capturedAt", {
              time: getCapturedAtFormatter().format(capturedAt),
            })}
      </span>
    </SettingsRow>
  );
};
