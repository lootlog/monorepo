import { BandSection } from "@lootlog/ui/components/band-section";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useTranslation } from "react-i18next";

export const AnnouncementSkeletonSection = () => {
  const { t } = useTranslation();

  return (
    <BandSection
      id="settings-announcement-skeleton"
      title={t("settings.announcement.title")}
      description={t("settings.announcement.description")}
    >
      <div className="flex max-w-2xl items-center justify-between gap-4">
        <span className="text-sm leading-none font-medium">
          {t("settings.announcement.toggleLabel")}
        </span>
        <Skeleton className="h-5 w-9 rounded-full" />
      </div>
      <div className="grid gap-2">
        <span className="text-sm leading-none font-medium">
          {t("settings.announcement.label")}
        </span>
        <Skeleton className="h-28 w-full max-w-2xl rounded-lg" />
      </div>
    </BandSection>
  );
};
