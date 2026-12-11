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
    <div className="flex max-w-2xl flex-col gap-2">
      <span className="text-sm font-medium">
        {t("settings.announcement.previewLabel")}
      </span>
      <p
        className="rounded-md border bg-muted/40 px-3 py-2 text-sm"
        style={{ overflowWrap: "anywhere" }}
      >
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
