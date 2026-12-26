import { cn } from "cn";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, History, Info } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@lootlog/ui/components/popover";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import type { EventRanking } from "@/lib/api/event-types";
import { formatPoints, formatSignedPoints } from "../../utils/format-points";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";

type EventRankingPointsProps = {
  ranking: EventRanking;
  canViewHistory: boolean;
  highlighted: boolean;
};

export const EventRankingPoints = ({
  ranking,
  canViewHistory,
  highlighted,
}: EventRankingPointsProps) => {
  const { t } = useTranslation();
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const pointsValue = (
    <>
      <span
        className={cn(
          "text-sm tabular-nums",
          highlighted ? "font-bold text-primary" : "font-medium",
        )}
      >
        {formatPoints(ranking.totalPoints)}
      </span>
      <span
        className={cn(
          "text-xs font-medium",
          highlighted ? "text-primary" : "text-muted-foreground",
        )}
      >
        {t("events.common.pointsShort")}
      </span>
    </>
  );

  if (!ranking.pointsModified) {
    return (
      <span className="flex items-center justify-end gap-1 text-sm">
        {pointsValue}
      </span>
    );
  }

  if (!canViewHistory) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              className="flex items-center justify-end gap-1 text-sm"
              tabIndex={0}
              aria-label={t("events.points.modified")}
            >
              <Info className="size-3.5 shrink-0 text-signal-timer" />
              {pointsValue}
            </span>
          }
        />
        <TooltipContent>
          <p>{t("events.points.modified")}</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Popover open={isHistoryOpen} onOpenChange={setIsHistoryOpen}>
      <Tooltip>
        <PopoverTrigger
          render=<TooltipTrigger
            render={
              <button
                type="button"
                aria-label={t("events.points.history")}
                className="-mr-1 ml-auto flex min-h-9 items-center justify-end gap-1 rounded-md px-1 text-sm focus-ring transition-colors hover:bg-muted/50"
              />
            }
          />
        >
          <Info className="size-3.5 shrink-0 text-signal-timer" />
          {pointsValue}
        </PopoverTrigger>
        <TooltipContent>
          <p>{t("events.points.history")}</p>
        </TooltipContent>
      </Tooltip>

      <PopoverContent className="w-80 overflow-hidden p-0" align="end">
        <div className="flex max-h-(--available-height) flex-col">
          <div className="border-b border-border p-3">
            <div className="flex items-center gap-2">
              <History className="size-4 text-muted-foreground" />
              <h2 className="text-sm font-medium">
                {t("events.points.history")}
              </h2>
            </div>
          </div>
          <ScrollArea className="min-h-0 max-h-60">
            {ranking.editHistory.length > 0 ? (
              <div className="space-y-2 p-2">
                {ranking.editHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="border-b border-border/70 p-2 text-sm last:border-b-0"
                  >
                    <div className="mb-1 flex items-center gap-2 text-muted-foreground">
                      <span className="text-xs">
                        {timestampToDate(entry.editedAt)}
                      </span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-xs">
                        {entry.editType === "RANKING"
                          ? t("events.points.historyTypeRanking")
                          : t("events.points.historyTypeKill")}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {t("events.points.historyEditedBy", {
                        editorName:
                          entry.editedByName ??
                          t("events.points.historyEditorUnknown"),
                      })}
                    </p>
                    <div className="flex items-center gap-2 font-medium">
                      <span className="text-destructive">
                        {formatPoints(entry.previousPoints)}
                      </span>
                      <ArrowRight className="size-3 text-muted-foreground" />
                      <span className="text-signal-ready">
                        {formatPoints(entry.newPoints)}
                      </span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-xs text-primary">
                        {formatSignedPoints(entry.deltaPoints)}
                      </span>
                    </div>
                    {entry.comment ? (
                      <p className="mt-2 whitespace-pre-wrap break-words rounded-md bg-muted px-2 py-1.5 text-xs text-muted-foreground">
                        {entry.comment}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                compact
                scene="history"
                icon={History}
                title={t("events.points.noHistory")}
              />
            )}
          </ScrollArea>
        </div>
      </PopoverContent>
    </Popover>
  );
};
