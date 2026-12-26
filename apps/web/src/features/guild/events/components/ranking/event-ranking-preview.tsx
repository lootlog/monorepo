import { getRankingSelection } from "./event-ranking-selection";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { Trophy } from "lucide-react";
import type { EventRanking, EventHeroNpc } from "@/lib/api/event-types";
import { BandSection } from "@lootlog/ui/components/band-section";
import { useState } from "react";
import { EventRankingHeroSelect } from "./event-ranking-hero-select";
import { EventRankingLeaderboard } from "./event-ranking-leaderboard";

interface EventRankingPreviewProps {
  rankings: EventRanking[];
  heroNpcs: EventHeroNpc[];
  guildId: string;
  eventId: string;
  limit?: number;
  currentMemberId?: number;
  pinViewer?: boolean;
}

export const EventRankingPreview = ({
  rankings,
  heroNpcs,
  guildId,
  eventId,
  limit = 5,
  currentMemberId,
  pinViewer,
}: EventRankingPreviewProps) => {
  const { t } = useTranslation();
  const [selectedHeroName, setSelectedHeroName] = useState<string | null>(null);

  const { effectiveSelectedHeroName, filteredRankings } = getRankingSelection(
    heroNpcs,
    rankings,
    selectedHeroName,
  );

  if (heroNpcs.length === 0) {
    return null;
  }

  return (
    <BandSection
      id="event-ranking-preview"
      title={t("events.ranking.title")}
      tiled
      trailing={
        <div className="flex items-center gap-3">
          {currentMemberId !== undefined && (
            <ChevronLink
              render={
                <Link
                  to="/$guildId/events/$eventId/members/$memberId"
                  params={{
                    guildId,
                    eventId,
                    memberId: String(currentMemberId),
                  }}
                />
              }
            >
              {t("events.myProfile")}
            </ChevronLink>
          )}
          {rankings.length > 0 && (
            <ChevronLink
              aria-label={t("events.ranking.viewAll")}
              render=<Link
                to="/$guildId/events/$eventId/ranking"
                params={{ guildId, eventId }}
              />
            >
              {t("events.ranking.viewAllShort")}
            </ChevronLink>
          )}
        </div>
      }
    >
      <EventRankingHeroSelect
        heroes={heroNpcs}
        rankings={rankings}
        value={effectiveSelectedHeroName}
        onValueChange={setSelectedHeroName}
      />

      <div
        key={effectiveSelectedHeroName}
        className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200"
      >
        {filteredRankings.length === 0 ? (
          <EmptyState
            compact
            scene="ranking"
            icon={Trophy}
            title={t("events.ranking.noRanking")}
          />
        ) : (
          <EventRankingLeaderboard
            rankings={filteredRankings}
            guildId={guildId}
            eventId={eventId}
            limit={limit}
            currentMemberId={currentMemberId}
            pinViewer={pinViewer}
          />
        )}
      </div>
    </BandSection>
  );
};
