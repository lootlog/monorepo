import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { activeEventTarget } from "@lootlog/domain/event-hero-visibility";
import {
  getListTileLinkClassName,
  LIST_TILE_HOVER_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { TileChevron } from "@/components/common/tile-chevron";
import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import type { EventHeroNpc, EventTimer } from "@/lib/api/event-types";
import { useEventPresence } from "../../hooks/socket/use-event-presence";
import { isSpawnWindowOpen } from "../../utils/is-spawn-window-open";
import { getMapStatus, isCoverageGap } from "./map-status";

type EventGapsLinkProps = {
  guildId: string;
  eventId: string;
  world: string;
  rows: readonly { hero: EventHeroNpc; timer?: EventTimer }[];
};

export function EventGapsLink({
  guildId,
  eventId,
  world,
  rows,
}: EventGapsLinkProps) {
  const { t } = useTranslation();
  const now = useMinuteTimestamp();
  const { presenceData } = useEventPresence({ guildId, world });

  const count = rows
    .filter(({ timer }) => isSpawnWindowOpen(timer, now))
    .flatMap(({ hero }) => {
      const policy = activeEventTarget(hero);

      return [
        ...(hero.maps ?? []),
        ...(hero.locations ?? []).flatMap((location) => location.maps),
      ].filter((map) => isCoverageGap(getMapStatus(map, presenceData, policy)));
    }).length;

  if (count === 0) return null;

  return (
    <div className={cn("flex", LIST_TILE_RULE_CLASS, LIST_TILE_HOVER_CLASS)}>
      <Link
        to="/$guildId/events/$eventId/guard"
        params={{ guildId, eventId }}
        search={{ filter: "gaps" }}
        className={cn(
          getListTileLinkClassName(false),
          "group/tile text-sm font-medium",
        )}
      >
        <MapPin aria-hidden className="size-4 shrink-0 text-signal-alert" />
        <span className="min-w-0 flex-1">
          {t("events.guard.openGaps", { count })}
        </span>
        <TileChevron />
      </Link>
    </div>
  );
}
