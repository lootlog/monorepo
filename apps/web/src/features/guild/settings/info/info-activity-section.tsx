import { BandSection } from "@lootlog/ui/components/band-section";
import { DetailField } from "@/components/common/detail-field";
import { useTranslation } from "react-i18next";

type InfoActivitySectionProps = {
  hasData: boolean;
  lastAttempt: string;
  lastSuccess: string;
  lastError: string;
};

export const InfoActivitySection = ({
  hasData,
  lastAttempt,
  lastSuccess,
  lastError,
}: InfoActivitySectionProps) => {
  const { t } = useTranslation();

  return (
    <BandSection
      id="guild-info-activity"
      title={t("settings.guildInfo.activity.title")}
    >
      <dl className="-my-2.5 divide-y divide-border/60 tabular-nums">
        <DetailField label={t("settings.guildInfo.fields.lastAttempt")}>
          {lastAttempt}
        </DetailField>
        <DetailField label={t("settings.guildInfo.fields.lastSuccess")}>
          {lastSuccess}
        </DetailField>
        <DetailField label={t("settings.guildInfo.fields.lastError")}>
          {hasData ? lastError : t("settings.guildInfo.notAvailable")}
        </DetailField>
      </dl>
    </BandSection>
  );
};
