import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import { Clock, Context, Effect, Layer } from "effect";
import { eq, inArray } from "drizzle-orm";
import { ApiDatabase } from "#src/database/drizzle/database";
import { organizationAnnouncementTable } from "#src/database/drizzle/organization-announcement.schema";
import type { OrganizationAnnouncement } from "#src/contracts/guilds/schemas";
import { AccountOrganizationOperationError } from "./account-organization-data.js";

type DataEffect<A> = Effect.Effect<A, AccountOrganizationOperationError>;

type StoredAnnouncement = Pick<
  typeof organizationAnnouncementTable.$inferSelect,
  "guildId" | "text" | "enabled" | "updatedAt"
>;

const toAnnouncement = ({
  text,
  enabled,
  updatedAt,
}: StoredAnnouncement): OrganizationAnnouncement => ({
  text,
  enabled,
  updatedAt: updatedAt.toISOString(),
});

const announcementColumns = {
  guildId: organizationAnnouncementTable.guildId,
  text: organizationAnnouncementTable.text,
  enabled: organizationAnnouncementTable.enabled,
  updatedAt: organizationAnnouncementTable.updatedAt,
};

export class OrganizationAnnouncementData extends Context.Service<
  OrganizationAnnouncementData,
  {
    readonly get: (
      guildId: string,
    ) => DataEffect<OrganizationAnnouncement | null>;
    readonly getMany: (
      guildIds: ReadonlyArray<string>,
    ) => DataEffect<Record<string, OrganizationAnnouncement | null>>;
    readonly set: (options: {
      readonly guildId: string;
      readonly text: string;
      readonly enabled: boolean;
      readonly userId: string;
    }) => DataEffect<OrganizationAnnouncement | null>;
  }
>()("@lootlog/api/http-api/organization-announcement/data") {
  static readonly layerDatabase = Layer.effect(
    OrganizationAnnouncementData,
    Effect.map(ApiDatabase, (database) => {
      const operation = <A, E>(name: string, effect: Effect.Effect<A, E>) =>
        effect.pipe(
          withAdapterSpan(name, "ApiDatabase"),
          Effect.mapError(
            (cause) => new AccountOrganizationOperationError({ cause }),
          ),
        );

      const getMany = (guildIds: ReadonlyArray<string>) =>
        operation(
          "organization-announcement.read",
          guildIds.length === 0
            ? Effect.succeed([])
            : database
                .select(announcementColumns)
                .from(organizationAnnouncementTable)
                .where(
                  inArray(organizationAnnouncementTable.guildId, [...guildIds]),
                ),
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

      return OrganizationAnnouncementData.of({
        get: (guildId) =>
          getMany([guildId]).pipe(Effect.map((all) => all[guildId] ?? null)),
        getMany,
        set: ({ guildId, text, enabled, userId }) =>
          Effect.gen(function* () {
            if (text.length === 0) {
              yield* operation(
                "organization-announcement.delete",
                database
                  .delete(organizationAnnouncementTable)
                  .where(eq(organizationAnnouncementTable.guildId, guildId)),
              );

              return null;
            }

            const updatedAt = new Date(yield* Clock.currentTimeMillis);

            const rows = yield* operation(
              "organization-announcement.upsert",
              database
                .insert(organizationAnnouncementTable)
                .values({
                  guildId,
                  text,
                  enabled,
                  updatedByUserId: userId,
                  updatedAt,
                })
                .onConflictDoUpdate({
                  target: organizationAnnouncementTable.guildId,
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
