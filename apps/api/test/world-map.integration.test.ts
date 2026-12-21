import { expect, it } from "bun:test";
import { Effect } from "effect";
import { toPublicSystemHttpResponse } from "#src/http-api/access/public-system.access";
import { worldMapTable } from "#src/database/drizzle/world-map.schema";
import { makeWorldMap } from "#src/maps/world-map";
import { makeReadCacheFixture } from "./read-cache-fixtures.js";
import { createDatabaseBoundary } from "./database-fixtures.js";

const map = {
  mapId: 7,
  name: "Valley",
  width: 32,
  height: 32,
  file: "valley.png",
  gateways: [],
  spawns: [],
};

it("shares the atlas across readers until corroboration and limits reports per User before voting", async () => {
  const cache = makeReadCacheFixture();
  const { database, run, dispose } = await createDatabaseBoundary();

  try {
    const redis = await cache.connect();

    const catalog = () =>
      makeWorldMap(
        database,
        Effect.succeed([{ id: 7, name: map.name }]),
        redis,
      );

    const publisher = catalog();
    const reader = catalog();
    expect(await run(reader.atlas)).toEqual([]);
    await run(database.insert(worldMapTable).values({ mapId: 7, data: map }));
    const next = { ...map, width: 33 };

    for (let i = 0; i < 30; i++) await run(publisher.report(next, "a"));

    const last = { ...map, width: 34 };

    const rejection = await run(
      toPublicSystemHttpResponse(publisher.report(last, "a")),
    );

    expect(rejection?.status).toBe(429);
    expect(Number(rejection?.headers["retry-after"])).toBeGreaterThan(0);
    expect(await run(publisher.atlas)).toEqual([]);
    await run(publisher.report(next, "b"));
    expect(await run(reader.atlas)).toEqual([
      { mapId: 7, name: map.name, width: 33, height: 32, gateways: [] },
    ]);
    await run(reader.report(last, "b"));
    expect((await run(reader.read({ ids: "7" })))[0]?.width).toBe(33);
  } finally {
    await Promise.all([cache.close(), dispose()]);
  }
});
