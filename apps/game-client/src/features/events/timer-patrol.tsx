import { useGetWorldMap, getGetWorldMapQueryKey } from "@lootlog/client/main";
import { getFixedT } from "@/i18n/translation";
import { useLoadedTimers } from "@/hooks/api/use-timers";
import type { Timer } from "@/api/timers.api";
import { EventPatrol } from "./event-patrol";

const t = getFixedT("events");

type TimerIdentity = Pick<Timer, "world" | "guildId" | "npcId" | "timerKey">;

export function TimerPatrol({ timer }: { timer: TimerIdentity }) {
  const timers = useLoadedTimers(timer.world);

  const current = timers?.find(
    (item) =>
      !item.deletedAt &&
      item.guildId === timer.guildId &&
      (timer.timerKey
        ? item.timerKey === timer.timerKey
        : item.npcId === timer.npcId),
  );

  const params = { npcName: current?.npc.name };

  const maps = useGetWorldMap(params, {
    query: {
      queryKey: getGetWorldMapQueryKey(params),
      enabled: Boolean(current?.npc.name),
      staleTime: 3600000,
      retry: false,
    },
  });

  if (!current) return t("closed");

  const areas = maps.data?.flatMap((area) => {
    const spawn = area.spawns.find(
      (item) =>
        item.name === current.npc.name &&
        item.kind === current.npc.type &&
        item.lvl === current.npc.lvl,
    );

    return spawn
      ? [{ mapId: area.mapId, mapName: area.name, catalog: spawn.pos }]
      : [];
  });

  return (
    <EventPatrol
      key={current.maxSpawnTime}
      guildId={current.guildId}
      name={current.npc.name}
      level={current.npc.lvl}
      type={current.npc.type}
      cycle={current.maxSpawnTime}
      areas={areas}
    />
  );
}
