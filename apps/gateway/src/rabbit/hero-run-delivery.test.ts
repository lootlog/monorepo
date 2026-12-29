import { HERO_RUNS_FEATURE } from "@lootlog/protocol/realtime";
import { decodeRealtimeFrame } from "@lootlog/protocol/realtime/codec";
import { Capability } from "@lootlog/schema/permissions";
import { expect, test } from "bun:test";
import { Effect } from "effect";
import {
  makeHub,
  makeSession,
  makeTestSocket,
  membership,
} from "../../test/realtime-fixtures.js";
import { makeRabbitBridgeHarness } from "../../test/rabbit-fixtures.js";

test("routes a hero run revision only to compatible readers in its organization and world", async () => {
  const hub = makeHub();
  const { bridge, deliver } = makeRabbitBridgeHarness(hub);

  const subscribe = (
    connectionId: string,
    organizationId: string,
    world: string,
    compatible = true,
  ) => {
    const target = makeTestSocket(
      makeSession({
        connectionId,
        userId: connectionId,
        discordId: connectionId,
        features: compatible ? [HERO_RUNS_FEATURE] : [],
        guilds: [
          membership(organizationId, [
            Capability.LOOTLOG_HERO_SIGHTINGS_READ,
            Capability.LOOTLOG_TIMERS_READ,
          ]),
        ],
      }),
    );

    hub.register(target.socket);
    hub.subscribe(target.socket, {
      topic: "organization.timers",
      organizationId,
      world,
    });

    return target.sent;
  };

  const reader = subscribe("reader", "one", "jaruna");
  const foreign = subscribe("foreign", "two", "jaruna");
  const legacy = subscribe("legacy", "one", "jaruna", false);
  const elsewhere = subscribe("elsewhere", "one", "tempest");

  const payload = {
    guildId: "one",
    world: "jaruna",
    hero: { lvl: 258, key: "tepeyollotl" },
    id: 71,
    revision: 10,
  };

  const resumed = { ...payload, revision: 11 };

  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        yield* bridge.start();
        yield* deliver("guilds.hero-runs.update", payload, {
          messageId: "run-71-rev-10",
        });
        yield* deliver("guilds.hero-runs.update", resumed, {
          messageId: "run-71-rev-11",
          redelivered: true,
        });
      }),
    ),
  );

  expect(reader.map(decodeRealtimeFrame)).toEqual(
    [payload, resumed].map((run) => ({
      v: 1 as const,
      type: "hero-run.updated" as const,
      data: { organizationId: "one", payload: run },
    })),
  );
  expect(foreign).toEqual([]);
  expect(legacy).toEqual([]);
  expect(elsewhere).toEqual([]);
});
