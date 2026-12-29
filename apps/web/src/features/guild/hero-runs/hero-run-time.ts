import type { HeroRunResponseDto } from "@lootlog/client/main";

export const heroRunEndTime = (run: HeroRunResponseDto) =>
  run.endedAt ?? run.lastActivityAt;
