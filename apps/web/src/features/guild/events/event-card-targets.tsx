import { NpcSearchTile } from "@/components/tiles/npc-search-tile";
import { partition } from "es-toolkit";
import type { EventListItemResponseDto } from "@lootlog/client/main";
import { parseMsToTime } from "@lootlog/datetime";
import { Button } from "@lootlog/ui/components/button";
import { cn } from "cn";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { HeroTimerCountdownState } from "./components/heroes/hero-timer-countdown-state";

type Props = {
  heroes: EventListItemResponseDto["heroNpcs"];
  timers: ReadonlyMap<string, HeroTimerCountdownState> | undefined;
};

export function EventCardTargets({ heroes, timers }: Props) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);

  const [open, rest] = partition(
    heroes,
    (hero) => timers?.get(hero.id)?.phase === "open",
  );

  const limit = Math.max(3, open.length);
  const targets = [...open, ...rest];

  return (
    <div className="grid grid-cols-1 gap-1.5 @min-[23rem]/tile:grid-cols-2 @min-[34rem]/tile:flex @min-[34rem]/tile:flex-wrap @min-[34rem]/tile:items-center">
      {targets.slice(0, expanded ? targets.length : limit).map((hero) => {
        const timer = timers?.get(hero.id);
        const respawning = timer?.phase === "open";

        return (
          <div
            key={hero.id}
            className={cn(
              "flex min-w-0 items-center gap-1 rounded-md py-1 ps-1 pe-2.5 text-xs @min-[34rem]/tile:gap-2 @min-[34rem]/tile:ps-2 @min-[34rem]/tile:pe-4",
              respawning ? "bg-signal-ready/10" : "bg-muted/50",
            )}
          >
            {hero.npcIcon && (
              <NpcSearchTile icon={hero.npcIcon} className="max-h-8" />
            )}
            <div className="min-w-0">
              <div className="wrap-anywhere font-medium">{hero.npcName}</div>
              {timers && (
                <div
                  className={cn(
                    "flex flex-wrap items-center gap-x-1 tabular-nums",
                    respawning ? "text-signal-ready" : "text-muted-foreground",
                  )}
                >
                  {respawning && (
                    <span className="font-semibold">
                      {t("events.list.spawning")}
                      <span className="hidden @min-[26rem]/tile:inline">
                        {" "}
                        ·
                      </span>
                    </span>
                  )}
                  {!timer ? (
                    t("events.heroes.noTimer")
                  ) : timer.phase === "expired" ? (
                    t("events.heroes.timerExpired")
                  ) : (
                    <span>
                      {t(
                        respawning
                          ? "events.heroes.untilMax"
                          : "events.heroes.untilMin",
                        { time: parseMsToTime(timer.timeLeftMilliseconds) },
                      )}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
      {targets.length > limit && (
        <Button
          type="button"
          className="pointer-events-auto relative"
          size="sm"
          variant="ghost"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded
            ? t("events.sidebarBanner.collapse")
            : t("events.sidebarBanner.showMore", {
                count: targets.length - limit,
              })}
        </Button>
      )}
    </div>
  );
}
