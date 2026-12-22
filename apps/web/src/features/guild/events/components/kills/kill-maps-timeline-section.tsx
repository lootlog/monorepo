import { BandSection } from "@lootlog/ui/components/band-section";
import type { TFunction } from "i18next";
import { useParams } from "@tanstack/react-router";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useGetEventKillTimeline } from "@lootlog/client/main";
import { KillMapsTimelineTable } from "./kill-maps-timeline-table";
import { QueryErrorNotice } from "@/components/common/query-error-notice";

interface KillMapsTimelineSectionProps {
  eventId: string;
  heroId: string;
  killId: string;
  minSpawnTimeAtKill: string;
  endTime: Date;
  t: TFunction;
}

export const KillMapsTimelineSection = ({
  eventId,
  heroId,
  killId,
  minSpawnTimeAtKill,
  endTime,
  t,
}: KillMapsTimelineSectionProps) => {
  const { guildId } = useParams({ strict: false });

  const {
    data: mapsTimeline,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useGetEventKillTimeline(
    { guildId: guildId ?? "", eventId, heroId, killId },
    { query: { enabled: Boolean(guildId), placeholderData: undefined } },
  );

  if (isLoading) {
    return (
      <BandSection
        id="kill-map-coverage"
        title={t("events.killDetail.mapCoverage.title")}
        tiled
      >
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton
            key={index}
            className="h-12 w-full rounded-none border-b border-sidebar-border"
          />
        ))}
      </BandSection>
    );
  }

  if (!mapsTimeline?.length && !isError) return null;

  const startTime = new Date(minSpawnTimeAtKill);

  const sortedMaps = [...(mapsTimeline ?? [])].sort((leftMap, rightMap) => {
    const gapCountDifference = rightMap.gaps.length - leftMap.gaps.length;

    if (gapCountDifference !== 0) return gapCountDifference;

    return leftMap.mapName.localeCompare(rightMap.mapName);
  });

  return (
    <BandSection
      id="kill-map-coverage"
      title={t("events.killDetail.mapCoverage.title")}
      count={sortedMaps.length}
      tiled
    >
      {isError && (
        <QueryErrorNotice
          message={t("events.killDetail.mapCoverage.error")}
          onRetry={() => void refetch()}
          isRetrying={isFetching}
        />
      )}
      <KillMapsTimelineTable
        maps={sortedMaps}
        startTime={startTime}
        endTime={endTime}
        t={t}
      />
    </BandSection>
  );
};
