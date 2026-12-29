import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type { KillHistoryEntry } from "@lootlog/client/main";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { KillMonsterCell } from "./kill-monster-cell";

type KillHistoryRowProps = {
  eventId: string;
  guildId: string;
  kill: KillHistoryEntry;
  children: ReactNode;
};

export function KillHistoryRow({
  eventId,
  guildId,
  kill,
  children,
}: KillHistoryRowProps) {
  const { t } = useTranslation();

  return (
    <div
      className={cn(
        "relative flex min-h-16 items-center gap-2 py-2 sm:gap-3",
        LIST_TILE_HOVER_CLASS,
        LIST_TILE_INSET_CLASS,
      )}
    >
      <span
        title={t("events.kills.killNumber")}
        className="min-w-6 shrink-0 text-xs font-semibold text-muted-foreground tabular-nums"
      >
        {kill.killNumber}
      </span>
      <div className="min-w-0 flex-1">
        <KillMonsterCell
          eventId={eventId}
          guildId={guildId}
          kill={kill}
          alwaysShowsDate
          linksTile
        />
      </div>
      {children}
    </div>
  );
}
