import { act, render, renderHook, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { createRealtimeTest } from "@/test/realtime-test";
import { captureRuntimeMessages } from "@/test/test-runtime-window";
import { useEventPreferences } from "./event-preferences";
import { EventAlerts } from "./event-alerts";

const targetRef = {
  eventId: "event",
  heroId: "ice",
  guildId: "guild-1",
  world: "luvia",
};

const access = createAccessPolicy({ capabilities: [] });

async function watchTarget(mode: "guard" | "all") {
  const test = createRealtimeTest();
  test.setSessionDiscordId("mine");
  const messages = captureRuntimeMessages();
  const options = { wrapper: test.wrapper };
  const prefs = renderHook(useEventPreferences, options);
  await waitFor(() => {
    act(() =>
      prefs.result.current.update({ notifications: { "guild-1": mode } }),
    );
    expect(prefs.result.current.values.notifications?.["guild-1"]).toBe(mode);
  });

  return { messages, options, prefs };
}

it("delivers a fresh targeted relief request only once, without re-announcing after reconnect or mute", async () => {
  const { messages, options, prefs } = await watchTarget("guard");
  const now = Date.parse("2026-03-21T12:00:00Z");

  const panel = (
    id: string,
    toMemberId: number,
    connected = true,
    delay = 10000,
  ) => (
    <EventAlerts
      targetRef={targetRef}
      guild="Clan"
      connected={connected}
      hidden
      hero={{
        id: "ice",
        npcName: "Hipotermia",
        npcLvl: 120,
        npcId: 1,
        npcIcon: null,
        locations: [],
        maps: [
          {
            id: id === "own2" ? "map2" : "map",
            mapName: "Grota",
            mapId: id === "own2" ? 9 : 8,
            locationId: null,
            assignedMembers: id.startsWith("own")
              ? [
                  {
                    id: 1,
                    name: "Tester",
                    userId: "mine",
                    avatar: null,
                    roles: [],
                  },
                ]
              : [],
            reliefRequests: [
              {
                id,
                toMemberId,
                memberId: 2,
                expiresAt: new Date(now + delay).toISOString(),
              },
            ],
          },
        ],
      }}
      timer={undefined}
      reviews={undefined}
      access={access}
      now={now}
      recipientId={1}
    />
  );

  const { rerender } = render(panel("initial", 1), options);
  rerender(panel("expired", 1, true, -1));
  rerender(panel("other", 3));
  expect(messages).toEqual([]);
  rerender(panel("fresh", 1));
  rerender(panel("fresh", 1));
  expect(messages).toHaveLength(1);
  expect(messages[0]).toContain("Grota");
  rerender(panel("offline", 1, false));
  rerender(panel("recovered", 1));
  rerender(panel("own1", 3));
  expect(messages).toHaveLength(2);
  rerender(panel("own2", 3));
  expect(messages).toHaveLength(3);
  act(() =>
    prefs.result.current.update({
      notifications: { "guild-1": "guard", "guild-1:ice": "muted" },
    }),
  );
  rerender(panel("muted", 1));
  expect(messages).toHaveLength(3);
});

it("announces a respawn window that opened while the game tab was in the background", async () => {
  const { messages, options } = await watchTarget("all");
  const opensAt = Date.parse("2026-03-21T12:00:00Z");

  const at = (now: number) => (
    <EventAlerts
      targetRef={targetRef}
      guild="Clan"
      connected
      hidden
      hero={{
        id: "ice",
        npcName: "Hipotermia",
        npcLvl: 120,
        npcId: 1,
        npcIcon: null,
        locations: [],
        maps: [],
      }}
      timer={{
        npcId: 1,
        npc: { name: "Hipotermia", icon: null },
        world: targetRef.world,
        minSpawnTime: new Date(opensAt).toISOString(),
        maxSpawnTime: new Date(opensAt + 3_600_000).toISOString(),
      }}
      reviews={undefined}
      access={access}
      now={now}
      recipientId={1}
    />
  );

  const { rerender } = render(at(opensAt - 600_000), options);
  expect(messages).toEqual([]);
  rerender(at(opensAt + 600_000));
  rerender(at(opensAt + 615_000));

  expect(messages).toHaveLength(1);
  expect(messages[0]).toContain("okno respu trwa");
});
