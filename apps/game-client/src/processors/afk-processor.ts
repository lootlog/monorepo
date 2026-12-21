import { publishPlayerPresence } from "@/lib/socket";
import type { GameEvent } from "@lootlog/margonem/game-events";

export class AfkProcessor {
  private previousStasis?: number;
  private previousLevel?: number;

  handle(event: GameEvent): void {
    const stasis = event.h?.stasis;

    const level = event.h?.lvl;

    if (
      (stasis === undefined || stasis === this.previousStasis) &&
      (level === undefined || level === this.previousLevel)
    )
      return;
    this.previousStasis = stasis ?? this.previousStasis;
    this.previousLevel = level ?? this.previousLevel;
    publishPlayerPresence();
  }
}
