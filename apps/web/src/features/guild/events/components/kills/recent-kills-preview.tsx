import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { BandSection } from "@lootlog/ui/components/band-section";
import { useRecentHeroKills } from "../../hooks/queries/use-recent-hero-kills";
import { EventKillsTable } from "./event-kills-table";

interface RecentKillsPreviewProps {
  guildId: string;
  eventId: string;
  heroId?: string;
  limit?: number;
}

export const RecentKillsPreview = ({
  guildId,
  eventId,
  heroId,
  limit = 5,
}: RecentKillsPreviewProps) => {
  const { t } = useTranslation();

  const {
    data: kills,
    isError,
    isLoading,
    isFetching,
    refetch,
  } = useRecentHeroKills({
    guildId,
    eventId,
    heroId,
    limit,
  });

  return (
    <BandSection
      id="event-recent-kills"
      title={t("events.kills.recentTitle")}
      tiled
      trailing={
        kills && kills.length > 0 ? (
          <ChevronLink
            render=<Link
              to={
                heroId
                  ? "/$guildId/events/$eventId/heroes/$heroId/kills"
                  : "/$guildId/events/$eventId/kills"
              }
              params={
                heroId ? { guildId, eventId, heroId } : { guildId, eventId }
              }
            />
          >
            {t("events.kills.viewAll")}
          </ChevronLink>
        ) : null
      }
    >
      <EventKillsTable
        variant="preview"
        limit={limit}
        eventId={eventId}
        guildId={guildId}
        hasError={isError}
        isLoading={isLoading}
        kills={kills ?? []}
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />
    </BandSection>
  );
};
