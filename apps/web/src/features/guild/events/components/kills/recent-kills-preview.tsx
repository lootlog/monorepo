import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { BandSection } from "@lootlog/ui/components/band-section";
import { useRecentHeroKills } from "../../hooks/queries/use-recent-hero-kills";
import type { EventHeroNpc } from "@/lib/api/event-types";
import { HeroTabs } from "../shared/hero-tabs";
import { EventKillsTable } from "./event-kills-table";

interface RecentKillsPreviewProps {
  guildId: string;
  eventId: string;
  heroId?: string;
  heroNpcs?: EventHeroNpc[];
  showHeroTabs?: boolean;
  limit?: number;
}

export const RecentKillsPreview = ({
  guildId,
  eventId,
  heroId,
  heroNpcs,
  showHeroTabs,
  limit = 5,
}: RecentKillsPreviewProps) => {
  const { t } = useTranslation();
  const [selectedHeroId, setSelectedHeroId] = useState<string | null>(null);

  const activeHeroId =
    showHeroTabs && heroNpcs && heroNpcs.length > 1
      ? (selectedHeroId ?? undefined)
      : heroId;

  const {
    data: kills,
    isError,
    isLoading,
    isFetching,
    refetch,
  } = useRecentHeroKills({
    guildId,
    eventId,
    heroId: activeHeroId,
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
                activeHeroId
                  ? "/$guildId/events/$eventId/heroes/$heroId/kills"
                  : "/$guildId/events/$eventId/kills"
              }
              params={
                activeHeroId
                  ? { guildId, eventId, heroId: activeHeroId }
                  : { guildId, eventId }
              }
            />
          >
            {t("events.kills.viewAll")}
          </ChevronLink>
        ) : null
      }
    >
      {showHeroTabs && heroNpcs && (
        <HeroTabs
          placement="section"
          heroes={heroNpcs}
          includeAll
          value={selectedHeroId ?? undefined}
          onValueChange={(heroId) => setSelectedHeroId(heroId ?? null)}
        />
      )}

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
