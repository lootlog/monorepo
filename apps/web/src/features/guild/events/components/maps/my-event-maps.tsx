import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import { BandSection } from "@lootlog/ui/components/band-section";
import { Button } from "@lootlog/ui/components/button";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import {
  getListTileLinkClassName,
  LIST_TILE_ACTIONS_CLASS,
  LIST_TILE_HOVER_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { useSelfAssignment } from "../../hooks/mutations/use-self-assignment";
import { formatTimeShort } from "../../utils/format-date";
import { getHeroMaps } from "../../utils/hero-map-coverage";
import type { EventHeroTableRow } from "../heroes/event-heroes-table-columns";
import { HeroTimerDisplay } from "../heroes/hero-timer-display";
import { HeroAvatar } from "../shared/hero-avatar";

type MyEventMapsProps = {
  guildId: string;
  eventId: string;
  rows: readonly EventHeroTableRow[];
  memberId?: number;
};

export function MyEventMaps({
  guildId,
  eventId,
  rows,
  memberId,
}: MyEventMapsProps) {
  const { t } = useTranslation();
  const { leave, pending } = useSelfAssignment(guildId, eventId);

  const mine = rows.flatMap(({ hero, timer }) => {
    const maps = getHeroMaps(hero).filter((map) =>
      map.assignedMembers.some((member) => member.id === memberId),
    );

    return maps.length > 0 ? [{ hero, timer, maps }] : [];
  });

  const mapIds = mine.flatMap(({ maps }) => maps.map((map) => map.id));

  if (mapIds.length === 0) return null;

  return (
    <BandSection
      id="my-event-maps"
      title={t("events.myMaps.title")}
      count={mapIds.length}
      tiled
      trailing={
        <ConfirmDialog
          trigger={
            <Button variant="outline" size="sm" loading={pending > 0}>
              {t("events.myMaps.leaveAll")}
            </Button>
          }
          title={t("events.myMaps.leaveAll")}
          description={t("events.myMaps.leaveAllDescription", {
            count: mapIds.length,
          })}
          confirmButtonLabel={t("events.myMaps.leaveAll")}
          cancelButtonLabel={t("common.cancel")}
          pending={pending > 0}
          onConfirm={async () => {
            await leave(mapIds);
          }}
        />
      }
    >
      <ul>
        {mine.map(({ hero, timer, maps }) => (
          <li
            key={hero.id}
            data-list-tile
            className={cn(
              "flex min-h-14 items-center",
              LIST_TILE_RULE_CLASS,
              LIST_TILE_HOVER_CLASS,
            )}
          >
            <Link
              to="/$guildId/events/$eventId/heroes/$heroId"
              params={{ guildId, eventId, heroId: hero.id }}
              className={getListTileLinkClassName(true)}
            >
              <HeroAvatar hero={hero} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {hero.npcName}
                </span>
                <span className="block text-xs wrap-anywhere text-muted-foreground">
                  {maps.map((map) => map.mapName).join(", ")}
                </span>
              </span>
            </Link>
            <div className={LIST_TILE_ACTIONS_CLASS}>
              {timer && (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {t("events.myMaps.until", {
                    time: formatTimeShort(new Date(timer.maxSpawnTime)),
                  })}
                </span>
              )}
              <HeroTimerDisplay timer={timer} t={t} />
            </div>
          </li>
        ))}
      </ul>
    </BandSection>
  );
}
