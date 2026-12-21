import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { Button } from "@lootlog/ui/components/button";
import {
  getListEventWindowHistoryQueryKey,
  listEventWindowHistory,
  type ListEventWindowHistoryOutcome,
  type ListEventWindowHistoryPathParameters,
} from "@lootlog/client/main";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { useCursorInfiniteQuery } from "../../hooks/queries/use-cursor-infinite-query";
import { EventHistoryExport } from "./event-history-export";

type Props = {
  params: ListEventWindowHistoryPathParameters;
  heroId?: string;
  outcome: ListEventWindowHistoryOutcome;
};

const stamp = (time: string) => new Date(time).toLocaleString(PRODUCT_LOCALE);

export function WindowHistory({ params, heroId, outcome }: Props) {
  const { t } = useTranslation();
  const filters = { heroId, outcome, limit: 25 };

  const query = useCursorInfiniteQuery({
    enabled: !!params.guildId && !!params.eventId,
    queryKey: getListEventWindowHistoryQueryKey(params, filters),
    fetchPage: (cursor, signal) =>
      listEventWindowHistory(params, { ...filters, cursor }, { signal }),
  });

  if (query.isLoading)
    return (
      <p className="p-3 text-sm" role="status">
        {t("common.loading")}
      </p>
    );

  if (query.error || !query.data)
    return (
      <QueryErrorNotice
        message={t("events.error")}
        onRetry={() => void query.refetch()}
      />
    );
  const rows = query.data.pages.flatMap((page) => page.items);

  if (!rows.length)
    return (
      <p className="p-3 text-sm text-muted-foreground">
        {t("events.contributions.noWindows")}
      </p>
    );

  return (
    <section className="grid gap-3 p-3 text-sm">
      <div className="flex justify-end">
        <EventHistoryExport
          key={JSON.stringify([params, heroId, outcome])}
          disabled={false}
          params={{ ...params, heroId, outcome }}
        />
      </div>
      {rows.map((row) => (
        <div
          key={row.id}
          className="grid gap-2 border-t pt-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          <ChevronLink
            render={
              <Link
                to="/$guildId/events/$eventId/heroes/$heroId"
                params={{ ...params, heroId: row.heroId }}
              />
            }
          >
            {row.name} · {t("events.contributions." + row.outcome)}
          </ChevronLink>
          <p>
            {t("events.contributions.openedAt")} · {stamp(row.openedAt)}
          </p>
          <p>
            {stamp(row.minSpawnTime)} – {stamp(row.maxSpawnTime)}
          </p>
          {row.closedAt && (
            <p>
              {t("events.contributions.closedAt")} · {stamp(row.closedAt)}
            </p>
          )}
          {row.reason && (
            <p className="sm:col-span-2 break-words text-muted-foreground">
              {t("events.contributions.reason")} · {row.reason}
            </p>
          )}
        </div>
      ))}
      {query.hasNextPage && (
        <Button
          size="sm"
          variant="outline"
          loading={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {t("events.contributions.loadMore")}
        </Button>
      )}
    </section>
  );
}
