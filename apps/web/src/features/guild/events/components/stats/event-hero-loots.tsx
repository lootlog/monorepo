import { EmptyState } from "@lootlog/ui/components/empty-state";
import { Button } from "@lootlog/ui/components/button";
import { useTranslation } from "react-i18next";
import { Capability } from "@lootlog/schema/permissions";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { BandSection } from "@lootlog/ui/components/band-section";
import { Package } from "lucide-react";
import { useEventLoots } from "../../hooks/queries/use-event-loots";
import { LootsListItem } from "@/features/guild/loots-list/components/loots-list/loots-list-item";
import { LootDetailsDialog } from "@/features/guild/loots-list/components/loots-list/loot-details-dialog";
import { EmbeddedLootRowsSkeleton } from "../shared/embedded-loot-rows-skeleton";

interface EventHeroLootsProps {
  guildId: string;
  eventId: string;
  heroId?: string;
  killId?: string;
  limit?: number;
}

export const EventHeroLoots = ({
  guildId,
  eventId,
  heroId,
  killId,
  limit = 10,
}: EventHeroLootsProps) => {
  const { t } = useTranslation();
  const { data: policy } = useGuildPermissions();
  const canRead = policy?.allows(Capability.LOOTLOG_LOOTS_READ) ?? false;

  const query = useEventLoots(
    { guildId, eventId },
    { heroId, killId, limit },
    canRead,
  );

  if (!canRead) return null;
  const loots = query.data?.pages.flatMap((page) => page.items) ?? [];

  const isEmpty = !loots.length && !query.isError && !query.isLoading;

  return (
    <>
      <BandSection
        id={killId ? "kill-matching-loots" : "event-recent-loots"}
        title={t(
          killId ? "events.killDetail.matchingLoots" : "events.loots.title",
        )}
        fill={isEmpty}
        tiled
      >
        {query.isLoading ? (
          <EmbeddedLootRowsSkeleton rows={Math.min(limit, 3)} />
        ) : isEmpty ? (
          <EmptyState
            compact
            scene="loot"
            icon={Package}
            title={t(
              killId ? "events.killDetail.noLoots" : "events.loots.noLoots",
            )}
          />
        ) : (
          <div className="divide-y divide-sidebar-border motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200">
            {loots.map((loot) => (
              <LootsListItem key={loot.id} loot={loot} variant="embedded" />
            ))}
          </div>
        )}
        {query.isError ? (
          <QueryErrorNotice
            message={t("events.killDetail.lootsError")}
            onRetry={() =>
              void (query.isFetchNextPageError
                ? query.fetchNextPage()
                : query.refetch())
            }
          />
        ) : (
          query.hasNextPage && (
            <div className="flex justify-center p-2">
              <Button
                variant="outline"
                size="sm"
                loading={query.isFetchingNextPage}
                disabled={query.isFetching}
                onClick={() => void query.fetchNextPage()}
              >
                {t("events.loots.more")}
              </Button>
            </div>
          )
        )}
      </BandSection>
      <LootDetailsDialog />
    </>
  );
};
