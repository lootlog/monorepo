import { getEventHeroNpcId } from "@lootlog/domain/npc-identity";
import { resolveNpcType } from "@lootlog/domain/npc-routing";
import { parseFiniteNumber } from "@lootlog/schema/numbers";
import {
  parseTimerNpcRouting,
  timerNpcField,
} from "#src/timers/timer-projection";
import type { eventHeroNpcTable } from "#src/database/drizzle/event.schema";
import type { EventHeroTimer } from "./event-timers.port.js";

type Hero = Pick<
  typeof eventHeroNpcTable.$inferSelect,
  "id" | "npcId" | "npcLvl" | "npcType" | "npcName"
>;

function timerDetails(timer: EventHeroTimer) {
  const npc = parseTimerNpcRouting(timer.npc);

  return {
    npcId: timer.npcId,
    minSpawnTime: timer.minSpawnTime,
    maxSpawnTime: timer.maxSpawnTime,
    npc: { name: npc?.name ?? "", icon: npc?.icon ?? null },
    level: parseFiniteNumber(timerNpcField(timer.npc, "lvl")),
    type: resolveNpcType(npc),
  };
}

type TimerDetails = ReturnType<typeof timerDetails>;

export function overlapsEventStart(
  timer: { maxSpawnTime: Date } | null | undefined,
  startsAt?: Date | null,
) {
  return !!timer && (!startsAt || timer.maxSpawnTime >= startsAt);
}

export function indexEventTimers(
  heroes: Hero[],
  timers: EventHeroTimer[],
  startsAt: Date | null,
) {
  const reserved = new Set(heroes.map(getEventHeroNpcId));
  const byId = new Map<number, TimerDetails>();

  const byName = new Map(
    heroes.flatMap((hero) =>
      hero.npcId === null ? [[hero.npcName, hero] as const] : [],
    ),
  );

  const candidates = new Map<string, TimerDetails | null>();

  for (const timer of timers) {
    if (!overlapsEventStart(timer, startsAt)) continue;

    if (reserved.has(timer.npcId)) {
      if (!byId.has(timer.npcId)) byId.set(timer.npcId, timerDetails(timer));
      continue;
    }

    if (timer.npcId <= 0) continue;
    const details = timerDetails(timer);
    const hero = byName.get(details.npc.name);

    if (!hero) continue;

    if (hero.npcLvl && details.level && hero.npcLvl !== details.level) continue;

    if (details.type && hero.npcType !== details.type) continue;
    candidates.set(hero.id, candidates.has(hero.id) ? null : details);
  }

  return (hero: Hero) =>
    byId.get(getEventHeroNpcId(hero)) ?? candidates.get(hero.id);
}
