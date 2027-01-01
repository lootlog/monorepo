import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import { Clock, Context, Effect, Layer } from "effect";
import { eq, inArray } from "drizzle-orm";
import { ApiDatabase } from "#src/database/drizzle/database";
import { guildAnnouncementTable } from "#src/database/drizzle/guild-announcement.schema";
import type { GuildAnnouncement } from "#src/contracts/guilds/schemas";
import {
  accountGuildOperation,
  type AccountGuildOperationError,
} from "./account-guild-data.js";

type DataEffect<A> = Effect.Effect<A, AccountGuildOperationError>;

type StoredAnnouncement = Pick<
  typeof guildAnnouncementTable.$inferSelect,
  "guildId" | "text" | "enabled" | "updatedAt"
>;

const toAnnouncement = ({
  text,
  enabled,
  updatedAt,
}: StoredAnnouncement): GuildAnnouncement => ({
  text,
  enabled,
  updatedAt: updatedAt.toISOString(),
});

const announcementColumns = {
  guildId: guildAnnouncementTable.guildId,
  text: guildAnnouncementTable.text,
  enabled: guildAnnouncementTable.enabled,
  updatedAt: guildAnnouncementTable.updatedAt,
};

export class GuildAnnouncementData extends Context.Service<
  GuildAnnouncementData,
  {
    readonly get: (guildId: string) => DataEffect<GuildAnnouncement | null>;
    readonly getMany: (
      guildIds: ReadonlyArray<string>,
    ) => DataEffect<Record<string, GuildAnnouncement | null>>;
    readonly set: (options: {
      readonly guildId: string;
      readonly text: string;
      readonly enabled: boolean;
      readonly userId: string;
    }) => DataEffect<GuildAnnouncement | null>;
  }
>()("@lootlog/api/http-api/guild-announcement/data") {
  static readonly layerDatabase = Layer.effect(
    GuildAnnouncementData,
    Effect.map(ApiDatabase, (database) => {
      const operation = <A, E>(name: string, effect: Effect.Effect<A, E>) =>
        effect.pipe(
          withAdapterSpan(name, "ApiDatabase"),
          accountGuildOperation,
        );

      const getMany = (guildIds: ReadonlyArray<string>) =>
        operation(
          "organization-announcement.read",
          guildIds.length === 0
            ? Effect.succeed([])
            : database
                .select(announcementColumns)
                .from(guildAnnouncementTable)
                .where(inArray(guildAnnouncementTable.guildId, [...guildIds])),
        ).pipe(
          Effect.map((rows) => {
            const byGuildId = new Map(rows.map((row) => [row.guildId, row]));

            return Object.fromEntries(
              guildIds.map((guildId) => {
                const row = byGuildId.get(guildId);

                return [guildId, row ? toAnnouncement(row) : null];
              }),
            );
          }),
        );

      return GuildAnnouncementData.of({
        get: (guildId) =>
          getMany([guildId]).pipe(Effect.map((all) => all[guildId] ?? null)),
        getMany,
        set: ({ guildId, text, enabled, userId }) =>
          Effect.gen(function* () {
            if (text.length === 0) {
              yield* operation(
                "organization-announcement.delete",
                database
                  .delete(guildAnnouncementTable)
                  .where(eq(guildAnnouncementTable.guildId, guildId)),
              );

              return null;
            }

            const updatedAt = new Date(yield* Clock.currentTimeMillis);

            const rows = yield* operation(
              "organization-announcement.upsert",
              database
                .insert(guildAnnouncementTable)
                .values({
                  guildId,
                  text,
                  enabled,
                  updatedByUserId: userId,
                  updatedAt,
                })
                .onConflictDoUpdate({
                  target: guildAnnouncementTable.guildId,
                  set: { text, enabled, updatedByUserId: userId, updatedAt },
                })
                .returning(announcementColumns),
            );

            const row = rows[0];

            return row ? toAnnouncement(row) : null;
          }),
      });
    }),
  );
}
