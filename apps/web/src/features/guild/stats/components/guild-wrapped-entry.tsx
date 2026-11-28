import { BandSection } from "@lootlog/ui/components/band-section";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { Capability } from "@lootlog/schema/permissions";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { WRAPPED_YEAR } from "@/features/wrapped/wrapped-year";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { useUserFeature } from "@/hooks/api/user/use-user-feature";

export const GuildWrappedEntry = ({ guildId }: { guildId: string }) => {
  const { t } = useTranslation();
  const { data: accessPolicy } = useGuildPermissions();
  const isAvailable = useUserFeature("wrapped");

  if (!isAvailable || !accessPolicy?.allows(Capability.LOOTLOG_LOOTS_READ))
    return null;

  return (
    <BandSection
      id="guild-wrapped"
      title={t("common.stats.wrapped.title", { year: WRAPPED_YEAR })}
      description={t("common.stats.wrapped.description")}
      tiled
      trailing={
        <ChevronLink
          render=<Link to="/$guildId/wrapped" params={{ guildId }} />
        >
          {t("common.stats.wrapped.open")}
        </ChevronLink>
      }
    >
      {null}
    </BandSection>
  );
};
