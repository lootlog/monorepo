import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@lootlog/ui/components/button";
import { toast } from "@lootlog/ui/lib/toast";
import {
  listEventWindowHistory,
  type EventWindowHistoryItemsItem,
  type ListEventWindowHistoryOutcome,
  type KillHistoryEntry,
} from "@lootlog/client/main";
import { downloadEventCsv } from "../../utils/event-csv";
import { eventHistoryPage } from "../../hooks/queries/use-event-kill-history";

type HistoryParams = {
  guildId: string;
  eventId: string;
  heroId?: string;
  outcome?: ListEventWindowHistoryOutcome;
};

async function readHistory(
  { guildId, eventId, heroId, outcome }: HistoryParams,
  signal: AbortSignal,
) {
  const rows: (KillHistoryEntry | EventWindowHistoryItemsItem)[] = [];
  const visited = new Set<string>();
  let cursor: string | undefined;

  do {
    signal.throwIfAborted();

    const page = outcome
      ? await listEventWindowHistory(
          { guildId, eventId },
          { heroId, outcome, limit: 100, cursor },
          { signal },
        )
      : await eventHistoryPage(
          { guildId, eventId },
          { heroId, limit: 100, cursor },
          signal,
        );

    rows.push(...page.items);
    cursor = page.nextCursor ?? undefined;

    if (cursor) {
      if (visited.has(cursor)) throw new Error("Repeated history cursor");
      visited.add(cursor);
    }
  } while (cursor);

  return rows;
}

export function EventHistoryExport({
  params,
  disabled,
}: {
  params: HistoryParams;
  disabled: boolean;
}) {
  const { t } = useTranslation();

  const download = useMutation({
    mutationFn: (controller: AbortController) =>
      readHistory(params, controller.signal),
    onError: (_error, controller) => {
      if (!controller.signal.aborted)
        toast.error(t("events.statistics.exportError"));
    },
  });

  const controller = download.variables;
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- stop pending history requests when leaving the export scope
  useEffect(() => () => controller?.abort(), [controller]);

  const start = () =>
    download.mutate(new AbortController(), {
      onSuccess: (items, controller) => {
        if (controller.signal.aborted) return;

        if (params.outcome) {
          downloadEventCsv("event-windows", [
            [
              t("events.kills.monster"),
              t("events.statistics.outcome"),
              t("events.contributions.openedAt"),
              t("events.respawn.minSpawnTime"),
              t("events.respawn.maxSpawnTime"),
              t("events.contributions.closedAt"),
              t("events.contributions.reason"),
            ],
            ...items.flatMap((item) =>
              "openedAt" in item
                ? [
                    [
                      item.name,
                      t("events.contributions." + item.outcome),
                      item.openedAt,
                      item.minSpawnTime,
                      item.maxSpawnTime,
                      item.closedAt,
                      item.reason,
                    ],
                  ]
                : [],
            ),
          ]);

          return;
        }

        downloadEventCsv("history", [
          [
            t("events.statistics.number"),
            t("events.kills.monster"),
            t("events.kills.date"),
            t("events.kills.participants"),
            t("events.kills.manualClose"),
            t("events.statistics.outcome"),
            t("events.respawn.minSpawnTime"),
            t("events.respawn.maxSpawnTime"),
          ],
          ...items.flatMap((kill) =>
            "killedAt" in kill
              ? [
                  [
                    kill.killNumber,
                    kill.heroNpc.npcName,
                    kill.killedAt,
                    kill.participantCount,
                    Number(kill.isManualClose),
                    kill.outcome
                      ? t("events.statistics." + kill.outcome)
                      : null,
                    kill.minSpawnTimeAtKill,
                    kill.maxSpawnTimeAtKill,
                  ],
                ]
              : [],
          ),
        ]);
      },
    });

  return (
    <Button
      variant="chip"
      size="lg"
      disabled={disabled && !download.isPending}
      onClick={download.isPending ? () => download.variables.abort() : start}
    >
      {t(
        download.isPending
          ? "events.statistics.cancelExport"
          : "events.statistics.exportAll",
      )}
    </Button>
  );
}
