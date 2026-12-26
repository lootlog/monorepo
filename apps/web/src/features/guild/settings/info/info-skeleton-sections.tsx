import { BandSection } from "@lootlog/ui/components/band-section";
import { DetailField } from "@/components/common/detail-field";
import { SkeletonLine } from "@lootlog/ui/components/skeleton-line";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useTranslation } from "react-i18next";

const badgeSkeleton = (
  <Skeleton
    render={<span />}
    className="block h-5 w-24 rounded-(--badge-radius)"
  />
);

const DISCORD_PERMISSIONS = [
  "ViewChannel",
  "SendMessages",
  "EmbedLinks",
  "AttachFiles",
  "ReadMessageHistory",
];

const valueSkeleton = <SkeletonLine className="h-3.5 w-40 max-w-full" />;

export const InfoSettingsSkeletonSections = () => {
  const { t } = useTranslation();

  return (
    <>
      <BandSection
        id="guild-info-sync-skeleton"
        title={t("settings.guildInfo.syncStatus")}
        trailing=<Skeleton className="h-8 w-8 min-[23rem]:w-37.5 rounded-lg" />
      >
        <dl className="-my-2.5 divide-y divide-border/60 tabular-nums">
          <DetailField label={t("settings.guildInfo.fields.status")}>
            {badgeSkeleton}
          </DetailField>
          <DetailField label={t("settings.guildInfo.fields.channels")}>
            {valueSkeleton}
          </DetailField>
        </dl>
      </BandSection>
      <BandSection
        id="guild-info-permissions-skeleton"
        title={t("settings.guildInfo.permissionSection.title")}
        trailing={badgeSkeleton}
      >
        <div className="grid gap-x-4 gap-y-3 min-[23rem]:grid-cols-2 sm:grid-cols-3">
          {DISCORD_PERMISSIONS.map((permission) => (
            <Skeleton key={permission} className="h-4 w-40 max-w-full" />
          ))}
        </div>
      </BandSection>
      <BandSection
        id="guild-info-activity-skeleton"
        title={t("settings.guildInfo.activity.title")}
      >
        <dl className="-my-2.5 divide-y divide-border/60 tabular-nums">
          <DetailField label={t("settings.guildInfo.fields.lastAttempt")}>
            {valueSkeleton}
          </DetailField>
          <DetailField label={t("settings.guildInfo.fields.lastSuccess")}>
            {valueSkeleton}
          </DetailField>
          <DetailField label={t("settings.guildInfo.fields.lastError")}>
            {valueSkeleton}
          </DetailField>
        </dl>
      </BandSection>
    </>
  );
};
