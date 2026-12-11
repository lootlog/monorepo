import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { inArray } from "drizzle-orm";
import { Effect, Layer, ManagedRuntime } from "effect";
import {
  ApiDatabase,
  ApiDatabaseLive,
} from "../src/database/drizzle/database.js";
import { organizationAnnouncementTable } from "../src/database/drizzle/organization-announcement.schema.js";
import { guildTable } from "../src/database/drizzle/organization.schema.js";
import { OrganizationAnnouncementData } from "../src/guilds/organization-announcement-data.js";

const runtime = ManagedRuntime.make(
  OrganizationAnnouncementData.layerDatabase.pipe(
    Layer.provideMerge(ApiDatabaseLive),
  ),
);

const guildId = "announcement-guild";

const otherGuildId = "announcement-other-guild";

const guildIds = [guildId, otherGuildId];

const run = <A, E>(
  use: (data: OrganizationAnnouncementData["Service"]) => Effect.Effect<A, E>,
) => runtime.runPromise(Effect.flatMap(OrganizationAnnouncementData, use));

const set = (id: string, text: string, enabled = true) =>
  run((data) => data.set({ guildId: id, text, enabled, userId: "admin-user" }));

describe("Organization announcements against migrated PostgreSQL", () => {
  beforeEach(async () => {
    await runtime.runPromise(
      Effect.gen(function* () {
        const db = yield* ApiDatabase;
        yield* db
          .delete(organizationAnnouncementTable)
          .where(inArray(organizationAnnouncementTable.guildId, guildIds));
        yield* db.delete(guildTable).where(inArray(guildTable.id, guildIds));
        yield* db.insert(guildTable).values(
          guildIds.map((id) => ({
            id,
            name: id,
            ownerId: "owner",
            updatedAt: new Date(0),
          })),
        );
      }),
    );
  });
  afterAll(async () => {
    await runtime.dispose();
  });

  it("replaces one Organization's announcement without touching another, keeps the text while disabled and clears it with empty text", async () => {
    await set(guildId, "Pierwsza wersja");
    await set(otherGuildId, "Inna organizacja");
    const replaced = await set(guildId, "Druga wersja", false);

    expect(replaced).toMatchObject({ text: "Druga wersja", enabled: false });
    expect(
      await run((data) => data.getMany([guildId, otherGuildId, "missing"])),
    ).toEqual({
      [guildId]: replaced,
      [otherGuildId]: expect.objectContaining({ text: "Inna organizacja" }),
      missing: null,
    });

    expect(await set(guildId, "", false)).toBeNull();
    expect(await run((data) => data.get(guildId))).toBeNull();
    expect(await run((data) => data.get(otherGuildId))).toMatchObject({
      text: "Inna organizacja",
      enabled: true,
    });
  });
});
