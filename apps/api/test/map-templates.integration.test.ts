import { afterAll, beforeAll, expect, it } from "bun:test";
import { Effect } from "effect";
import { ApiDatabase } from "../src/database/drizzle/database.js";
import { guildTable } from "../src/database/drizzle/organization.schema.js";
import { MapTemplatesData } from "../src/map-templates/map-templates-data.js";
import { createDatabaseBoundary } from "./database-fixtures.js";
import { createGuildFixture } from "./organization-fixtures.js";

const boundary = await createDatabaseBoundary();

const maps = [{ id: 10, name: "Ithan" }];

const withData = <A, E>(
  use: (data: MapTemplatesData["Service"]) => Effect.Effect<A, E>,
) =>
  boundary.run(
    Effect.flatMap(MapTemplatesData, use).pipe(
      Effect.provide(MapTemplatesData.layerDatabase),
    ),
  );

beforeAll(async () => {
  await boundary.run(
    Effect.flatMap(ApiDatabase, (db) =>
      db.insert(guildTable).values(createGuildFixture({ id: "guild-a" })),
    ),
  );
});

afterAll(() => boundary.dispose());

it("reports a template name the Organization already uses as taken", async () => {
  const [route, other] = await withData((data) =>
    Effect.all([
      data.create("guild-a", { name: "Trasa", maps }),
      data.create("guild-a", { name: "Inna", maps }),
    ]),
  );

  const failures = await withData((data) =>
    Effect.all([
      data.create("guild-a", { name: "Trasa", maps }).pipe(Effect.flip),
      data
        .update("guild-a", other.id, { name: route.name, maps })
        .pipe(Effect.flip),
    ]),
  );

  expect(failures.map((failure) => failure._tag)).toEqual([
    "MapTemplateNameTaken",
    "MapTemplateNameTaken",
  ]);
});
