import { catalogSpots } from "@lootlog/domain/hero-runs";
import { useState, useSyncExternalStore } from "react";
import { RefreshCw } from "lucide-react";
import { useHeroCatalog } from "../hooks/use-hero-catalog";
import {
  useGetHeroSpotVisits,
  type HeroSpotVisitDto,
  type WorldMapSnapshot,
} from "@lootlog/client/main";
import { canReadPolicyHeroSighting } from "@lootlog/protocol/realtime/access-policy";
import { AsyncContent } from "@/components/async-content";
import { SECTION_LABEL_CLASS_NAME } from "@/components/section-label";
import { TruncatedText } from "@/components/truncated-text";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { useSocket } from "@/contexts/socket-context";
import { getFixedT } from "@/i18n/translation";
import { canReadPresenceLocation } from "@/lib/online-players-presence";
import { formatSeenAgo } from "@/utils/format-seen-ago";
import { format } from "@/utils/local-date";

const t = getFixedT("heroRuns");

const PREVIEW_SIZE = 3;

type Spot = Pick<HeroSpotVisitDto, "mapName" | "mapId" | "x" | "y"> &
  Partial<Pick<HeroSpotVisitDto, "member" | "visitedAt">>;

const visitRows = (
  visits: HeroSpotVisitDto[],
  areas: WorldMapSnapshot[],
  heroName: string,
) => {
  const rows = new Map<string, Spot>();

  for (const visit of visits)
    rows.set(`${visit.mapId}:${visit.x}:${visit.y}`, visit);

  for (const area of areas) {
    const { mapId, name: mapName } = area;

    for (const [x, y] of catalogSpots(area, heroName) ?? []) {
      if (x === undefined || y === undefined) continue;
      const key = `${mapId}:${x}:${y}`;

      if (!rows.has(key)) rows.set(key, { mapId, mapName, x, y });
    }
  }

  return Array.from(rows);
};

type HeroSpotVisitsProps = {
  guildId: string;
  world: string;
  heroName: string;
  heroLvl: number;
  now: number;
};

export const HeroSpotVisits = ({
  guildId,
  world,
  heroName,
  heroLvl,
  now,
}: HeroSpotVisitsProps) => {
  const { socket, joined } = useSocket();
  const [showAll, setShowAll] = useState(false);

  const canRead = useSyncExternalStore(
    (notify) => {
      socket?.on("access.updated", notify);

      return () => {
        socket?.off("access.updated", notify);
      };
    },
    () => {
      const org = socket
        ?.getAccessPolicy()
        ?.organizations.find((item) => item.organizationId === guildId);

      return (
        !!org &&
        canReadPresenceLocation(org) &&
        canReadPolicyHeroSighting(org, heroLvl)
      );
    },
  );

  const enabled = joined && canRead;

  const query = useGetHeroSpotVisits(
    { guildId },
    { world, heroName },
    { query: { enabled, staleTime: 0, refetchInterval: 30_000, retry: false } },
  );

  const catalog = useHeroCatalog(enabled ? heroName : undefined);

  if (!enabled) return null;
  const visits = visitRows(query.data ?? [], catalog.data ?? [], heroName);
  const visible = showAll ? visits : visits.slice(0, PREVIEW_SIZE);

  return (
    <>
      <span className="ll:flex ll:min-w-0 ll:items-center ll:justify-between ll:gap-1">
        <TruncatedText className={SECTION_LABEL_CLASS_NAME}>
          {t("visits.title")}
        </TruncatedText>
        <IconButton
          label={t("visits.refresh")}
          disabled={query.isFetching}
          onClick={() => {
            void query.refetch();

            if (catalog.isError) void catalog.refetch();
          }}
        >
          <RefreshCw size={12} aria-hidden="true" />
        </IconButton>
      </span>
      <AsyncContent
        error={query.error}
        errorLabel={t("visits.loadError")}
        isLoading={query.isPending || (!visits.length && catalog.isPending)}
        loadingLabel={t("visits.loading")}
        retryLabel={t("actions.retry", { ns: "common" })}
      >
        {catalog.isError ? (
          <span role="alert" className="ll:text-warning">
            {t("visits.catalogError")}
          </span>
        ) : visits.length === 0 ? (
          <span className="ll:font-normal ll:text-muted-foreground">
            {t("visits.empty")}
          </span>
        ) : null}
        {visible.map(([key, { mapName, x, y, visitedAt, member }]) => (
          <span
            key={key}
            className="ll:flex ll:min-w-0 ll:items-center ll:gap-1.5 ll:min-h-5 ll:font-normal"
          >
            <TruncatedText className="ll:flex-1">{mapName}</TruncatedText>
            <span className="ll:min-w-12 ll:text-center ll:shrink-0 ll:tabular-nums">
              {t("visits.coordinates", { x, y })}
            </span>
            <span className="ll:flex ll:min-w-0 ll:w-[42%] ll:items-center ll:justify-end ll:gap-1 ll:text-muted-foreground">
              {member && visitedAt ? (
                <>
                  <TruncatedText>{member.displayName}</TruncatedText>
                  <time
                    className="ll:shrink-0 ll:tabular-nums"
                    dateTime={visitedAt}
                    title={format(new Date(visitedAt), "dd.MM.yyyy HH:mm:ss")}
                  >
                    {formatSeenAgo(now - Date.parse(visitedAt), "minute")}
                  </time>
                </>
              ) : (
                t("visits.unvisited")
              )}
            </span>
          </span>
        ))}
        {visits.length > PREVIEW_SIZE ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            aria-expanded={showAll}
            onClick={() => setShowAll(!showAll)}
          >
            {showAll
              ? t("visits.showLess")
              : t("visits.showAll", { count: visits.length })}
          </Button>
        ) : null}
      </AsyncContent>
    </>
  );
};
