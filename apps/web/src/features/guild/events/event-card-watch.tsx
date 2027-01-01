import type { EventListItemResponseDto } from "@lootlog/client/main";
import { buttonVariants } from "@lootlog/ui/lib/button-variants";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { ArrowRight, MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";

export function EventCardWatch({
  event,
  guildId,
  spawning,
  gaps,
}: {
  event: EventListItemResponseDto;
  spawning: number | undefined;
  gaps: number | undefined;
  guildId: string;
}) {
  const { t } = useTranslation();
  const activeWindows = spawning ?? event.activeWindows;
  const gapCount = gaps ?? event.gapCount;
  const hasGaps = (gapCount ?? 0) > 0;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3",
        hasGaps ? "border-signal-timer/25 bg-signal-timer/10" : "bg-muted/40",
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <MapPin
          aria-hidden
          className={cn("size-5 shrink-0", hasGaps && "text-signal-timer")}
        />
        <div className="space-y-0.5">
          {gapCount === undefined ? (
            <span className="text-sm font-medium">
              {t("events.list.unknownCoverage")}
            </span>
          ) : (
            <dl
              className={cn(
                "flex items-center gap-1 text-sm font-semibold",
                hasGaps && "text-signal-timer",
              )}
            >
              <dt>{t("events.list.gaps")}</dt>
              <dd className="tabular-nums">{gapCount}</dd>
            </dl>
          )}
          {activeWindows !== undefined && (
            <p className="text-xs text-muted-foreground">
              {t("events.list.respawning")} <span>{activeWindows}</span>
            </p>
          )}
        </div>
      </div>
      <Link
        to="/$guildId/events/$eventId/respawn-watch"
        params={{ guildId, eventId: event.id }}
        search={hasGaps ? { filter: "gaps" } : {}}
        aria-label={t(hasGaps ? "events.list.showGaps" : "events.list.guard", {
          name: event.name,
        })}
        className={cn(
          buttonVariants({
            variant: hasGaps ? "secondary" : "outline",
            size: "sm",
          }),
          "pointer-events-auto relative w-full @min-[34rem]/tile:w-auto",
          hasGaps && "bg-signal-timer text-background hover:bg-signal-timer/90",
        )}
      >
        {t(hasGaps ? "events.list.showEmpty" : "events.tabs.guard")}
        <ArrowRight aria-hidden />
      </Link>
    </div>
  );
}
