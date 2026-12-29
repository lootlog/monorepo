import { LIST_TILE_RULE_CLASS } from "@lootlog/ui/lib/list-tile";
import type { KillHistoryEntry } from "@lootlog/client/main";

import { useTranslation } from "react-i18next";
import { KillHistoryRow } from "./kill-history-row";
import { KillRespawnTime } from "./kill-respawn-time";

type EventKillTilesProps = {
  kills: KillHistoryEntry[];
  guildId: string;
  eventId: string;
};

export const EventKillTiles = ({
  kills,
  guildId,
  eventId,
}: EventKillTilesProps) => {
  const { t } = useTranslation();

  return (
    <ul>
      {kills.map((kill) => (
        <li key={kill.id} data-list-tile className={LIST_TILE_RULE_CLASS}>
          <KillHistoryRow eventId={eventId} guildId={guildId} kill={kill}>
            <div className="flex max-w-[32%] shrink-0 flex-col items-end gap-0.5 text-right text-sm">
              <div title={t("events.kills.respawnTime")}>
                <KillRespawnTime kill={kill} />
              </div>
              <span className="text-xs text-muted-foreground tabular-nums">
                {t("events.kills.participantCount", {
                  count: kill.participantCount,
                })}
              </span>
            </div>
          </KillHistoryRow>
        </li>
      ))}
    </ul>
  );
};
