import { expect, it } from "bun:test";
import { Effect, Schema } from "effect";
import { createDatabaseBoundary } from "../../test/database-fixtures.js";
import { WorldMapObservation } from "#src/contracts/maps/schemas";
import { worldMapTable } from "#src/database/drizzle/world-map.schema";
import { makeWorldMap } from "./world-map.js";

it("keeps coordinates on partial updates and rejects foreign map identifiers, out-of-bounds spawns and paths", async () => {
  const { run, database, dispose } = await createDatabaseBoundary();

  try {
    const pending = new Map<string, string>();

    const maps = makeWorldMap(
      database,
      Effect.succeed([{ id: 7, name: "Valley" }]),
      {
        eval: () => Effect.succeed([1, 0]),
        getOrSetJson: ({ factory }) => factory,
        invalidateScopes: () => Effect.void,
        setNxGet: (key, value) =>
          Effect.sync(() => {
            const old = pending.get(key);

            if (!old) pending.set(key, value);

            return old ?? null;
          }),
        set: (key, value) =>
          Effect.sync(() => {
            pending.set(key, value);
          }),
      },
    );

    const sample = Schema.decodeSync(WorldMapObservation)({
      mapId: 7,
      name: "Valley",
      width: 32,
      height: 32,
      file: "valley.2.png",
      gateways: [
        { id: 1, x: 0, y: 5 },
        { id: 2, x: 31, y: 9 },
      ],
      spawns: [
        {
          kind: "HERO",
          lvl: 72,
          name: "Hero",
          pos: [
            [0, 0],
            [31, 31],
          ],
        },
      ],
    });

    expect(
      Schema.is(WorldMapObservation)({ ...sample, file: "../valley.png" }),
    ).toBe(false);
    const report = (map: typeof sample) => run(maps.report(map, "one"));
    await report(sample);
    await report(sample);
    expect(await run(maps.atlas)).toEqual([]);
    await run(maps.report(sample, "two"));
    const initial = await run(maps.read({ ids: "7" }));
    expect(initial).toEqual([{ ...sample, revision: expect.any(String) }]);
    await report({ ...sample, width: 31 });
    await report({ ...sample, gateways: [], spawns: [] });
    await report({ ...sample, mapId: 8 });
    await report({ ...sample, gateways: [{ id: 2, x: 32, y: 0 }] });
    await run(maps.report({ ...sample, gateways: [], spawns: [] }, "two"));
    expect(await run(maps.atlas)).toEqual([
      {
        mapId: 7,
        name: sample.name,
        width: 32,
        height: 32,
        gateways: sample.gateways,
      },
    ]);
    expect(await run(maps.read({}))).toEqual([]);
    expect(await run(maps.read({ ids: "7" }))).toEqual(initial);
    expect(await run(maps.read({ npcName: "Hero" }))).toEqual(initial);
    expect(await run(maps.read({ npcName: "Other" }))).toEqual([]);
    expect(await run(maps.read({ npcName: "Other", ids: "7" }))).toEqual(
      initial,
    );
    const stored = () => run(database.select().from(worldMapTable));
    expect((await stored())[0]?.previousData).toBeNull();
    const changed = { ...sample, file: "valley.3.png" };
    await report(changed);
    expect(await run(maps.read({ ids: "7" }))).toEqual(initial);
    await run(maps.report(changed, "two"));
    const latest = await run(maps.read({ ids: "7" }));
    expect(latest).toEqual([{ ...changed, revision: expect.any(String) }]);
    expect((await stored())[0]?.previousData).toEqual(sample);
    expect(latest[0]?.revision).not.toBe(initial[0]?.revision);
  } finally {
    await dispose();
  }
});
