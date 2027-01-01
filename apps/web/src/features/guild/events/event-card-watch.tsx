import type { EventListItemResponseDto } from "@lootlog/client/main";
import { buttonVariants } from "@lootlog/ui/lib/button-variants";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { ArrowRight } from "lucide-react";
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
    <div className="flex flex-wrap items-center gap-3 border-t pt-3 @min-[62rem]/tile:border-t-0 @min-[62rem]/tile:pt-0">
      <div className="flex min-w-0 flex-1 items-center justify-evenly gap-3">
        {gapCount === undefined ? (
          <span className="text-xs text-muted-foreground">
            {t("events.list.unknownCoverage")}
          </span>
        ) : (
          <dl className="flex flex-1 flex-col items-center gap-0.5">
            <dt className="text-xs text-muted-foreground">
              {t("events.list.gaps")}
            </dt>
            <dd
              className={cn(
                "text-base font-semibold tabular-nums",
                hasGaps && "text-primary",
              )}
            >
              {gapCount}
            </dd>
          </dl>
        )}
        {activeWindows !== undefined && (
          <dl className="flex flex-1 flex-col items-center gap-0.5 border-s">
            <dt className="text-xs text-muted-foreground">
              {t("events.list.respawning")}
            </dt>
            <dd className="text-base font-semibold tabular-nums">
              {activeWindows}
            </dd>
          </dl>
        )}
      </div>
      <Link
        to="/$guildId/events/$eventId/respawn-watch"
        params={{ guildId, eventId: event.id }}
        search={hasGaps ? { filter: "gaps" } : {}}
        aria-label={t(hasGaps ? "events.list.showGaps" : "events.list.guard", {
          name: event.name,
        })}
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          "pointer-events-auto relative @max-[21rem]/tile:w-full",
        )}
      >
        {t(hasGaps ? "events.list.showEmpty" : "events.tabs.guard")}
        <ArrowRight aria-hidden />
      </Link>
    </div>
  );
}
