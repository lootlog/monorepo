import { groupBy } from "es-toolkit";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import {
  getGetWorldAtlasQueryKey,
  useGetWorldAtlas,
} from "@lootlog/client/main";
import { activeEventTarget } from "@lootlog/domain/event-hero-visibility";
import { WorldAtlas } from "@lootlog/ui/components/world-atlas";
import { Button } from "@lootlog/ui/components/button";
import type { EventHeroNpc } from "@/lib/api/event-types";
import { useEventPresence } from "../../hooks/socket/use-event-presence";
import { getMapStatus, isCoverageGap } from "./map-status";

export function EventAtlas({
  guildId,
  eventId,
  world,
  heroes,
}: {
  guildId: string;
  eventId: string;
  world: string;
  heroes: EventHeroNpc[];
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [selected, select] = useState<number>();

  const { presenceData } = useEventPresence({
    guildId,
    world: open ? world : undefined,
  });

  const atlas = useGetWorldAtlas({
    query: {
      enabled: open,
      queryKey: getGetWorldAtlasQueryKey(),
      staleTime: 3600000,
    },
  });

  const targets = open
    ? heroes.flatMap((hero) => {
        const maps = [
          ...(hero.maps ?? []),
          ...(hero.locations ?? []).flatMap((location) => location.maps),
        ];

        return maps.map((map) => ({
          hero,
          map,
          state: getMapStatus(map, presenceData, activeEventTarget(hero)),
        }));
      })
    : [];

  const grouped = new Map(
    Object.values(groupBy(targets, (row) => row.map.mapId)).flatMap((rows) =>
      rows[0] ? [[rows[0].map.mapId, rows] as const] : [],
    ),
  );

  const gaps = new Set(
    targets
      .filter((row) => isCoverageGap(row.state))
      .map((row) => row.map.mapId),
  );

  const status = new Map(
    Array.from(grouped, ([id, rows]) => [
      id,
      rows.length === 1
        ? t(`events.atlas.${rows[0]?.state}`)
        : t("events.atlas.gaps", {
            missing: rows.filter((r) => isCoverageGap(r.state)).length,
            count: rows.length,
          }),
    ]),
  );

  const active =
    selected !== undefined && grouped.has(selected)
      ? selected
      : (gaps.values().next().value ?? targets[0]?.map.mapId);

  return (
    <details
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="min-w-0 border-b"
    >
      <summary className="focus-ring-inset cursor-pointer p-3 text-sm font-medium">
        {t("events.atlas.overview")}
      </summary>
      {open && (
        <>
          {atlas.isError ? (
            <Button variant="outline" onClick={() => void atlas.refetch()}>
              {t("events.atlas.retry")}
            </Button>
          ) : (
            <WorldAtlas
              areas={atlas.data?.filter((area) => grouped.has(area.mapId))}
              status={status}
              gaps={gaps}
              onSelect={select}
              selected={active}
            />
          )}
          <div className="flex flex-wrap items-center gap-2 p-3 text-sm">
            <select
              aria-label={t("events.atlas.overview")}
              value={active}
              onChange={(e) => select(Number(e.currentTarget.value))}
              className="focus-ring h-8 max-w-full rounded-md border bg-background px-2"
            >
              {Array.from(grouped, ([id, rows]) => (
                <option key={id} value={id}>
                  {rows[0]?.map.mapName} · {status.get(id)}
                </option>
              ))}
            </select>
            {active !== undefined &&
              grouped.get(active)?.map(({ hero, state }) => (
                <Link
                  className="focus-ring rounded-md underline underline-offset-4"
                  key={hero.id}
                  to="/$guildId/events/$eventId/heroes/$heroId"
                  params={{ guildId, eventId, heroId: hero.id }}
                >
                  {hero.npcName} · {t(`events.atlas.${state}`)}
                </Link>
              ))}
          </div>
        </>
      )}
    </details>
  );
}
