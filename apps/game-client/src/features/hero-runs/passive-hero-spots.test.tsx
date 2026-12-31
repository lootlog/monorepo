import { createCatchingConfig } from "@/test/lootlog-config-fixtures";
import { act, render, waitFor } from "@testing-library/react";
import { expect, it, onTestFinished, vi } from "vitest";
import {
  getGetGuildPermissionsQueryKey,
  getGetUserLootlogConfigByAccountIdQueryKey,
} from "@lootlog/client/main";
import { configureApiClients } from "@lootlog/client/transport";
import { Capability } from "@lootlog/schema/permissions";
import { useSettingsStore } from "@/store/settings.store";
import { useNpcsStore } from "@/store/npcs.store";
import { useWindowsStore } from "@/store/windows.store";
import { createRealtimeTest } from "@/test/realtime-test";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { WorldMapProcessor } from "@/processors/world-map-processor";
import { decodeGameEvent } from "@/lib/margonem-runtime/decode-game-event";
import { HeroRuns } from "./hero-runs";
import { useHeroRunsStore } from "./hero-runs.store";

function prepareSpots() {
  const test = createRealtimeTest();
  test.setSessionDiscordId("discord");
  useHeroRunsStore.setState({ heroes: [], focusedKey: null });
  useWindowsStore.getState().setOpen("hero-runs", false);
  useSettingsStore.setState({ guildIdByCharId: { "1": "guild-1" } });
  useNpcsStore.getState().replaceNpcs([], true);

  const stand = (x: number, stasis = false) =>
    act(() =>
      setTestRuntimeGame({
        hero: { accountId: "1", characterId: "1", x, y: 5, stasis },
      }),
    );

  stand(5, true);
  const sent: unknown[] = [];

  const catalog = {
    positions: [
      [5, 5],
      [45, 5],
      [58, 5],
    ],
    reads: 0,
    uploaded: Promise.withResolvers<void>(),
  };

  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.example.test",
        fetch: async (input, init) => {
          const request = new Request(input, init);
          const path = new URL(request.url).pathname;

          if (path === "/maps/world") {
            if (request.method === "POST") {
              catalog.uploaded.resolve();

              return new Response(null);
            }

            catalog.reads++;

            return Response.json([
              {
                mapId: 42,
                name: "Ithan",
                file: "ithan.png",
                width: 64,
                height: 64,
                gateways: [],
                revision: "1",
                spawns: [
                  {
                    name: "Zoons",
                    lvl: 230,
                    kind: "HERO",
                    pos: catalog.positions,
                  },
                  { name: "Tanroth", lvl: 300, kind: "TITAN", pos: [[45, 5]] },
                ],
              },
            ]);
          }

          if (request.method === "POST") {
            sent.push({ path, body: await request.json() });

            return new Response(null, { status: 204 });
          }

          return Response.json([]);
        },
      },
    }),
  );
  const key = getGetUserLootlogConfigByAccountIdQueryKey({ accountId: "1" });
  test.queryClient.setQueryData(
    key,
    createCatchingConfig({ "1": ["guild-1", "guild-2"] }, "1"),
  );
  test.queryClient.setQueryData(
    getGetGuildPermissionsQueryKey({ guildId: "guild-1" }),
    [Capability.LOOTLOG_HERO_SIGHTINGS_WRITE],
  );

  const mount = async () => {
    render(<HeroRuns />, { wrapper: test.wrapper });
    test.open();
    await test.join(["guild-1", "guild-2"]);
  };

  return { test, key, stand, sent, catalog, mount };
}

it("shares only visible hero spots with the selected enabled organization even with no search and a closed window", async () => {
  const { test, key, stand, sent, mount } = prepareSpots();
  await mount();
  stand(45);
  await waitFor(() => expect(sent).toHaveLength(1));
  stand(46);
  act(() => {
    test.queryClient.setQueryData(
      key,
      createCatchingConfig({ "1": ["guild-2"] }, "1"),
    );
  });
  stand(58);
  expect(sent).toEqual([
    {
      path: "/guilds/guild-1/hero-runs/spot-visits",
      body: {
        world: "luvia",
        mapId: 42,
        accountId: "1",
        characterId: "1",
        spots: [{ heroName: "Zoons", x: 45, y: 5 }],
      },
    },
  ]);
});

it("reports a newly confirmed spawn while still in sight without replaying known visits", async () => {
  const { stand, sent, catalog, mount } = prepareSpots();
  const processor = new WorldMapProcessor();
  onTestFinished(() => {
    processor.reset();
    vi.useRealTimers();
  });
  vi.useFakeTimers();
  processor.handle(
    decodeGameEvent({
      town: { id: 42, name: "Ithan", x: 64, y: 64, file: "ithan.png" },
      handheld_minimap: {
        hero_localizations: [
          {
            name: "Zoons",
            lvl: 230,
            kind: "Normal",
            wtype: 80,
            pos: [
              [45, 5],
              [46, 5],
              [55, 5],
            ],
          },
        ],
      },
    }),
  );
  await mount();
  stand(5);
  expect(catalog.reads).toBe(0);
  stand(45);
  await act(() => vi.advanceTimersByTimeAsync(1_000));
  await catalog.uploaded.promise;

  const visit = (x: number) =>
    expect.objectContaining({
      body: expect.objectContaining({
        spots: [{ heroName: "Zoons", x, y: 5 }],
      }),
    });

  expect(sent).toEqual([visit(45)]);
  stand(43);
  catalog.positions.push([46, 5], [55, 5]);
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(sent).toEqual([visit(45), visit(46)]);
  const reads = catalog.reads;
  stand(44);
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(catalog.reads).toBe(reads);
  expect(sent).toEqual([visit(45), visit(46), visit(55)]);
});
