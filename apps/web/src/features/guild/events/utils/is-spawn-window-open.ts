import type { EventTimer } from "@/lib/api/event-types";

export const isSpawnWindowOpen = (
  timer: Pick<EventTimer, "minSpawnTime" | "maxSpawnTime"> | undefined,
  now: number,
) =>
  timer !== undefined &&
  Date.parse(timer.minSpawnTime) <= now &&
  now < Date.parse(timer.maxSpawnTime);
