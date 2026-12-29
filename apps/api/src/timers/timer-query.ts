import type { Effect } from "effect";
import { NpcTypeEnum } from "@lootlog/schema/npc-type";
import { eq, inArray, sql } from "drizzle-orm";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import { memberTable } from "#src/database/drizzle/organization.schema";
import { playerSnapshotTable } from "#src/database/drizzle/loot.schema";
import { timerTable } from "#src/database/drizzle/timer.schema";

export const selectTimersWithActors = (
  database: Pick<ApiDatabaseValue, "select">,
) =>
  database
    .select({
      timer: timerTable,
      member: memberTable,
      actorCharacter: playerSnapshotTable,
    })
    .from(timerTable)
    .leftJoin(memberTable, eq(memberTable.id, timerTable.createdById))
    .leftJoin(
      playerSnapshotTable,
      eq(playerSnapshotTable.id, timerTable.actorCharacterSnapshotId),
    );

export const heroTimerCondition = () =>
  inArray(sql`upper(${timerTable.npc}->>'type')`, [
    NpcTypeEnum.HERO,
    NpcTypeEnum.EVENT_HERO,
  ]);

type TimerActorRow = Effect.Success<
  ReturnType<typeof selectTimersWithActors>
>[number];

export const withTimerActors = ({
  timer,
  member,
  actorCharacter,
}: TimerActorRow) => ({
  ...timer,
  member,
  actorCharacter,
});
