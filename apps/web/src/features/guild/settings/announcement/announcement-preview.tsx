import { useTranslation } from "react-i18next";

type AnnouncementPreviewProps = {
  guildName: string;
  text: string;
};

export const AnnouncementPreview = ({
  guildName,
  text,
}: AnnouncementPreviewProps) => {
  const { t } = useTranslation();

  return (
    <div className="mt-3 flex flex-col gap-2">
      <span className="text-sm font-medium">
        {t("settings.announcement.previewLabel")}
      </span>
      <p className="rounded-lg border bg-muted/40 p-3 text-sm wrap-anywhere">
        {text ? (
          t("settings.announcement.previewLine", { guild: guildName, text })
        ) : (
          <span className="text-muted-foreground">
            {t("settings.announcement.previewEmpty")}
          </span>
        )}
      </p>
      <p className="text-xs text-muted-foreground">
        {t("settings.announcement.previewNotice")}
      </p>
    </div>
  );
};
