import { useQueries } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getHeroSightingsControllerGetHeroSightingHistoryQueryOptions } from "@lootlog/client/main";
import { AsyncContent } from "@/components/async-content";
import { ScrollArea } from "@/components/ui/scroll-area";
import { HeroSightingHistoryEntry } from "@/features/hero-sightings/components/hero-sighting-history-entry";
import type { HeroSightingRow } from "@/features/hero-sightings/hero-sighting-rows";
import type { HeroSightingMemberColors } from "@/features/hero-sightings/hooks/use-hero-sighting-member-colors";
import { useLootlogGuilds } from "@/hooks/use-lootlog-guilds";
import { getGuildNamesById } from "@/lib/api/generated-helpers";
import { EmptyState } from "@/components/empty-state";

type HeroSightingHistoryProps = {
  row: HeroSightingRow;
  now: number;
  memberColors: HeroSightingMemberColors;
};

export function HeroSightingHistory({
  row,
  now,
  memberColors,
}: HeroSightingHistoryProps) {
  const { t } = useTranslation("heroSightings");

  const {
    guildsQuery: { data: guilds },
  } = useLootlogGuilds();

  const guildNamesById = getGuildNamesById(guilds);
  const guildIds = [...new Set(row.sightings.map(({ guildId }) => guildId))];
  const showsGuildNames = guildIds.length > 1;

  const histories = useQueries({
    queries: guildIds.map((guildId) =>
      getHeroSightingsControllerGetHeroSightingHistoryQueryOptions(
        { guildId },
        { world: row.world, hero: row.hero.key },
      ),
    ),
  });

  return (
    <>
      <h2 className="ll:mt-0 ll:mb-1.5 ll:text-xs ll:font-semibold">
        {t("history.title", { name: row.hero.name })}
      </h2>
      <ScrollArea className="ll:max-h-64">
        {guildIds.map((guildId, index) => {
          const history = histories[index];
          const guildName = guildNamesById[guildId] ?? guildId;

          return (
            <section
              key={guildId}
              aria-label={showsGuildNames ? guildName : undefined}
            >
              {showsGuildNames ? (
                <h3 className="ll:my-1 ll:truncate ll:text-[11px] ll:font-semibold ll:text-muted-foreground">
                  {guildName}
                </h3>
              ) : null}
              <AsyncContent
                error={history?.error}
                errorLabel={t("history.loadError")}
                isLoading={history?.isPending ?? true}
                loadingLabel={t("history.loading")}
                onRetry={() => void history?.refetch()}
                retryLabel={t("actions.retry", { ns: "common" })}
              >
                {history?.data?.length === 0 ? (
                  <EmptyState description={t("history.empty")} />
                ) : (
                  <ul className="ll:m-0 ll:list-none ll:p-0">
                    {history?.data?.map((sighting) => (
                      <li key={sighting.id}>
                        <HeroSightingHistoryEntry
                          archived={row.archived}
                          sighting={sighting}
                          now={now}
                          memberColors={memberColors}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </AsyncContent>
            </section>
          );
        })}
      </ScrollArea>
    </>
  );
}
