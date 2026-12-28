import { act, render, waitFor } from "@testing-library/react";
import { expect, it, onTestFinished } from "vitest";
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
import { HeroRuns } from "./hero-runs";
import { useHeroRunsStore } from "./hero-runs.store";

it("shares only visible hero spots with the selected enabled organization even with no search and a closed window", async () => {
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
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.example.test",
        fetch: async (input, init) => {
          const request = new Request(input, init);
          const path = new URL(request.url).pathname;

          if (path === "/maps/world")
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
                    pos: [
                      [5, 5],
                      [45, 5],
                      [58, 5],
                    ],
                  },
                  { name: "Tanroth", lvl: 300, kind: "TITAN", pos: [[45, 5]] },
                ],
              },
            ]);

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
  test.queryClient.setQueryData(key, {
    "1": { catchingGuildIds: ["guild-1", "guild-2"] },
  });
  test.queryClient.setQueryData(
    getGetGuildPermissionsQueryKey({ guildId: "guild-1" }),
    [Capability.LOOTLOG_HERO_SIGHTINGS_WRITE],
  );
  render(<HeroRuns />, { wrapper: test.wrapper });
  test.open();
  await test.join(["guild-1", "guild-2"]);
  stand(45);
  await waitFor(() => expect(sent).toHaveLength(1));
  stand(46);
  act(() => {
    test.queryClient.setQueryData(key, {
      "1": { catchingGuildIds: ["guild-2"] },
    });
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
