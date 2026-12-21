import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { InvalidRequestError } from "@lootlog/protocol/http/errors";
import { Capability } from "@lootlog/schema/permissions";
import { expect, it } from "bun:test";
import { Effect, Schema } from "effect";
import {
  CreateEventRequest,
  UpdateEventRequest,
} from "#src/contracts/events/schemas";
import { guildTable } from "#src/database/drizzle/organization.schema";
import { worldMapTable } from "#src/database/drizzle/world-map.schema";
import { createDatabaseBoundary } from "../../../test/database-fixtures.js";
import { makeEventCreation } from "./event-creation.js";
import { makeEventUpdate } from "./event-update.js";
import { makeEventsCatalogRead } from "./events-catalog-read.js";

const guild = { id: "guild" };

const policy = createAccessPolicy({ capabilities: [Capability.OWNER] });

const grouped = {
  mapId: 17,
  mapName: "Las",
  locationName: "Zachód",
  spotOverrides: [
    [31, 15],
    [3, 4],
  ],
};

const standalone = { mapId: 18, mapName: "Miasto" };

const locations = [
  { name: "Rezerwa", order: 5 },
  { name: "Zachód", order: 1 },
];

const target = { npcName: "Kotołak", locations, maps: [grouped, standalone] };

async function setup({
  database,
  run,
}: Awaited<ReturnType<typeof createDatabaseBoundary>>) {
  await run(
    database.insert(guildTable).values({
      ...guild,
      name: "Guild",
      ownerId: "owner",
      updatedAt: new Date(0),
    }),
  );
  await run(
    database.insert(worldMapTable).values({
      mapId: 17,
      data: {
        mapId: 17,
        name: "Las",
        width: 32,
        height: 16,
        file: "west.png",
        gateways: [],
        spawns: [],
      },
    }),
  );

  const read = makeEventsCatalogRead(database, {
    getOrSetJson: (options) => options.factory,
  });

  const redis = { invalidateScopes: () => Effect.void };
  const create = makeEventCreation(database, redis);
  const update = makeEventUpdate(database, redis, read);

  const draft = (name: string) =>
    run(
      create(
        Schema.decodeSync(CreateEventRequest)({
          name,
          world: "fobos",
          status: "DRAFT",
          heroNpcs: [target],
        }),
        guild,
      ),
    );

  const save = (id: string, data: typeof UpdateEventRequest.Encoded) =>
    run(
      update(
        guild,
        id,
        Schema.decodeSync(UpdateEventRequest)(data),
        [],
        policy,
      ),
    );

  const layout = (id: string) => run(read.getEventMaps(guild, id, [], policy));

  return { draft, save, layout };
}

it("copies map groups into independent drafts and resumes ordered checkpoints when publishing", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const { draft, save, layout } = await setup(boundary);
    const template = await draft("[Szablon] Zima");
    const copy = await draft("Zima");
    const source = await layout(template.id);
    const result = await layout(copy.id);
    const copied = result.heroNpcs[0];
    expect(copied).toMatchObject({
      locations: [
        {
          name: "Zachód",
          order: 1,
          maps: [
            {
              mapId: 17,
              spotOverrides: grouped.spotOverrides,
              assignedMembers: [],
            },
          ],
        },
        { name: "Rezerwa", order: 5, maps: [] },
      ],
      maps: [{ mapId: 18, locationId: null, spotOverrides: null }],
    });
    expect(copied?.locations[0]?.id).not.toBe(
      source.heroNpcs[0]?.locations[0]?.id,
    );
    expect(copied?.locations[0]?.maps[0]?.locationId).toBe(
      copied?.locations[0]?.id,
    );

    const resumed = {
      ...target,
      maps: [
        { ...grouped, locationName: "Rezerwa", spotOverrides: [[1, 2]] },
        standalone,
      ],
    };

    const stamp = copy.updatedAt.toISOString();

    const saved = await save(copy.id, {
      heroNpcs: [resumed],
      expectedUpdatedAt: stamp,
    });

    await expect(
      save(copy.id, { heroNpcs: [target], expectedUpdatedAt: stamp }),
    ).rejects.toBeInstanceOf(InvalidRequestError);
    await save(copy.id, {
      status: "PUBLISHED",
      heroNpcs: [resumed],
      expectedUpdatedAt: saved.updatedAt.toISOString(),
    });
    expect((await layout(copy.id)).heroNpcs[0]?.locations).toMatchObject([
      { name: "Zachód", maps: [] },
      { name: "Rezerwa", maps: [{ mapId: 17, spotOverrides: [[1, 2]] }] },
    ]);
    expect(await layout(template.id)).toEqual(source);
  } finally {
    await boundary.dispose();
  }
});

it("rolls back draft replacement for unknown and duplicate groups or invalid checkpoint routes", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const { draft, save, layout } = await setup(boundary);
    const { id } = await draft("Zima");
    const before = await layout(id);

    for (const invalid of [
      { ...target, locations: [...locations, { name: "Zachód", order: 2 }] },
      { ...target, locations: [] },
      ...[
        [[32, 3]],
        [[1, 16]],
        [
          [1, 2],
          [1, 2],
        ],
      ].map((spotOverrides) => ({
        ...target,
        maps: [{ ...grouped, spotOverrides }],
      })),
    ]) {
      await expect(save(id, { heroNpcs: [invalid] })).rejects.toBeInstanceOf(
        InvalidRequestError,
      );
    }

    expect(await layout(id)).toEqual(before);
  } finally {
    await boundary.dispose();
  }
});

it("rejects unsupported bulk layout edits for retained published targets while preserving map renames", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const { draft, save, layout } = await setup(boundary);
    const { id } = await draft("Zima");
    await save(id, { status: "PUBLISHED" });
    const before = await layout(id);
    const map = { mapId: 17, mapName: "Bór" };
    const renamed = { npcName: target.npcName, maps: [map, standalone] };

    for (const request of [
      { ...renamed, locations: [] },
      { ...renamed, maps: [{ ...map, spotOverrides: null }, standalone] },
      { ...renamed, maps: [{ ...map, locationName: "Rezerwa" }, standalone] },
    ])
      await expect(save(id, { heroNpcs: [request] })).rejects.toBeInstanceOf(
        InvalidRequestError,
      );
    expect(await layout(id)).toEqual(before);
    await save(id, { heroNpcs: [renamed] });
    expect((await layout(id)).heroNpcs[0]?.locations[0]).toMatchObject({
      id: before.heroNpcs[0]?.locations[0]?.id,
      maps: [{ ...map, spotOverrides: grouped.spotOverrides }],
    });
  } finally {
    await boundary.dispose();
  }
});
