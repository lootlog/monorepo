import { useState, useSyncExternalStore } from "react";
import { RefreshCw } from "lucide-react";
import { useGetHeroSpotVisits } from "@lootlog/client/main";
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

  if (!enabled) return null;
  const visits = query.data ?? [];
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
          onClick={() => void query.refetch()}
        >
          <RefreshCw size={12} aria-hidden="true" />
        </IconButton>
      </span>
      <AsyncContent
        error={query.error}
        errorLabel={t("visits.loadError")}
        isLoading={query.isPending}
        loadingLabel={t("visits.loading")}
        retryLabel={t("actions.retry", { ns: "common" })}
      >
        {visits.length === 0 ? (
          <span className="ll:font-normal ll:text-muted-foreground">
            {t("visits.empty")}
          </span>
        ) : null}
        {visible.map(({ mapName, mapId, x, y, visitedAt, member }) => (
          <span
            key={`${mapId}:${x}:${y}`}
            className="ll:flex ll:min-w-0 ll:flex-col ll:font-normal"
          >
            <span className="ll:flex ll:min-w-0 ll:items-center ll:gap-1">
              <TruncatedText>{mapName}</TruncatedText>
              <span className="ll:shrink-0 ll:tabular-nums">
                {t("visits.coordinates", { x, y })}
              </span>
            </span>
            <span className="ll:flex ll:min-w-0 ll:items-center ll:justify-between ll:gap-1 ll:text-muted-foreground">
              <TruncatedText>{member.displayName}</TruncatedText>
              <time
                className="ll:shrink-0 ll:tabular-nums"
                dateTime={visitedAt}
                title={format(new Date(visitedAt), "dd.MM.yyyy HH:mm:ss")}
              >
                {formatSeenAgo(now - Date.parse(visitedAt), "minute")}
              </time>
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
