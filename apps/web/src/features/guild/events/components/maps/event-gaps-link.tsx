import { sumBy } from "es-toolkit/math";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  getListTileLinkClassName,
  LIST_TILE_HOVER_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { TileChevron } from "@/components/common/tile-chevron";
import type { EventHeroTableRow } from "../heroes/event-heroes-table-columns";

type EventGapsLinkProps = {
  guildId: string;
  eventId: string;
  rows: readonly Pick<EventHeroTableRow, "coverage">[];
};

export function EventGapsLink({ guildId, eventId, rows }: EventGapsLinkProps) {
  const { t } = useTranslation();
  const count = sumBy(rows, ({ coverage }) => coverage?.empty ?? 0);

  if (count === 0) return null;

  return (
    <div className={cn("flex", LIST_TILE_RULE_CLASS, LIST_TILE_HOVER_CLASS)}>
      <Link
        to="/$guildId/events/$eventId/respawn-watch"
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
