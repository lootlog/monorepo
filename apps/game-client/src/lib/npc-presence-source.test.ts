// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAccessPolicySnapshot } from "@lootlog/protocol/realtime/access-policy";
import type { ServerEvent } from "@lootlog/protocol/realtime";
import type { NpcPresenceSnapshot } from "@lootlog/schema/npc-presence";
import { Capability } from "@lootlog/schema/permissions";
import { createOnlinePlayersTest } from "@/test/online-players-fixtures";
import { NpcPresenceSource } from "./npc-presence-source";
import { getSocket } from "./socket";

const npc = { id: 101, lvl: 120, wt: 25, prof: "w", type: 2 };

const presence = (
  standing: boolean,
  revision: number,
  { world = "alpha", since = 5_000 } = {},
): ServerEvent => ({
  v: 1,
  type: "npc-presence.updated",
  data: {
    organizationId: "guild-1",
    world,
    revision,
    npc,
    standing,
    since,
  },
});

async function setup() {
  const harness = createOnlinePlayersTest();
  getSocket().connect();
  harness.open();
  await harness.join(
    ["guild-1"],
    createAccessPolicySnapshot(
      [
        {
          guild: { id: "guild-1", ownerId: "owner" },
          roles: [
            {
              permissions: [Capability.LOOTLOG_TIMERS_READ],
              lvlRangeFrom: 1,
              lvlRangeTo: 300,
            },
          ],
        },
      ],
      "user",
    ),
  );

  const fetchPresence = vi.spyOn(getSocket(), "fetchNpcPresence");
  const source = new NpcPresenceSource(getSocket(), "guild-1", "alpha");
  const release = source.retain();
  const changed = vi.fn();
  source.subscribeNpc(npc.id, changed);

  const answerFetch = async (data: NpcPresenceSnapshot) => {
    const request = harness.wire.frames.findLast(
      (frame) => "type" in frame && frame.type === "npc-presence.fetch",
    );

    if (!request || !("requestId" in request) || !request.requestId)
      throw new Error("Expected an NPC presence fetch");
    harness.wire.receive({
      v: 1,
      requestId: request.requestId,
      status: "success",
      data,
    });
    await fetchPresence.mock.results.at(-1)?.value;
  };

  return { harness, source, release, changed, answerFetch };
}

describe("NPC presence source", () => {
  afterEach(() => vi.useRealTimers());

  it("never lets a delayed update or an older snapshot resurrect an NPC that stopped standing", async () => {
    const { harness, source, release, answerFetch } = await setup();

    await harness.receive(presence(true, 4, { world: "beta" }));
    expect(source.getStanding(npc.id)).toBeUndefined();

    await harness.receive(presence(true, 4));
    expect(source.getStanding(npc.id)?.since).toBe(5_000);

    await harness.receive(presence(false, 6));
    await harness.receive(presence(true, 5));
    expect(source.getStanding(npc.id)).toBeUndefined();

    await answerFetch({ revision: 4, npcs: [{ npc, since: 5_000 }] });
    expect(source.getStanding(npc.id)).toBeUndefined();

    await harness.receive(presence(true, 5));
    expect(source.getStanding(npc.id)).toBeUndefined();
    release();
  });

  it("shows NPCs reported before it connected and forgets them on disconnect", async () => {
    const { harness, source, release, changed, answerFetch } = await setup();

    await answerFetch({
      revision: 9,
      npcs: [{ npc, since: 7_000, map: "Ithan" }],
    });
    expect(source.getStanding(npc.id)).toEqual({ since: 7_000, map: "Ithan" });

    harness.realtime.disconnect();
    expect(source.getStanding(npc.id)).toBeUndefined();
    expect(changed).toHaveBeenCalledTimes(2);
    release();
  });
});
