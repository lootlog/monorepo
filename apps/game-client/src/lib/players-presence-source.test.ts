import { publishedPresence } from "@/test/realtime-wire";
import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAccessPolicySnapshot } from "@lootlog/protocol/realtime/access-policy";
import {
  createOnlinePlayersTest,
  createOnlinePresence,
  createPresenceDelta,
  createPresencePolicy,
  createPresenceSnapshot,
  type PresenceSnapshotData,
} from "@/test/online-players-fixtures";
import { getSocket } from "./socket";
import { getPlayersPresenceSource } from "./players-presence-source";

describe("shared presence map projection", () => {
  afterEach(() => vi.restoreAllMocks());

  it("reads a Lootlog as soon as this character becomes visible there, without the policy debounce", async () => {
    const harness = createOnlinePlayersTest();
    getSocket().connect();
    harness.open();
    await harness.join(["guild-1"], createPresencePolicy());
    await harness.receive({
      v: 1,
      type: "permissions.updated",
      data: {
        organizationIds: ["guild-1"],
        subscriptionScopes: [],
        accessPolicy: createAccessPolicySnapshot(
          [{ guild: { id: "guild-1", ownerId: "owner" }, roles: [] }],
          "user",
        ),
        changes: [
          {
            organizationId: "guild-1",
            areas: ["presence"],
            restricted: true,
            expanded: false,
          },
        ],
      },
    });
    const source = getPlayersPresenceSource(getSocket(), "guild-1", "alpha");
    const release = source.subscribe(() => {});
    await source.refresh();
    expect(source.getSnapshot().accessState).toBe("forbidden");

    act(() => getSocket().setPresenceOrganizations(["guild-1"]));

    const publication = harness.wire.frames.findLast(
      (frame) => "type" in frame && frame.type === "presence.publish",
    );

    if (!publication || !("requestId" in publication) || !publication.requestId)
      throw new Error("Expected presence publication");
    await harness.receive({
      v: 1,
      type: "permissions.updated",
      data: {
        organizationIds: ["guild-1"],
        subscriptionScopes: [],
        accessPolicy: createPresencePolicy(),
        changes: [
          {
            organizationId: "guild-1",
            areas: ["presence"],
            restricted: false,
            expanded: true,
          },
        ],
      },
    });
    harness.wire.receive({
      v: 1,
      requestId: publication.requestId,
      status: "success",
      data: publishedPresence("presence-session"),
    });

    await waitFor(() => expect(harness.fetchPresence).toHaveBeenCalledOnce());
    await waitFor(() =>
      expect(source.getSnapshot().accessState).toBe("allowed"),
    );
    release();
  });

  it("shares one snapshot with rows and does no map notifications or animation work for a thousand same-map position updates", async () => {
    const harness = createOnlinePlayersTest();
    getSocket().connect();
    harness.open();
    await harness.join(["guild-1"], createPresencePolicy());
    const source = getPlayersPresenceSource(getSocket(), "guild-1", "alpha");
    const releaseRows = source.subscribe(() => {});
    await source.refresh();
    const release = source.retain();
    const changed = vi.fn();
    const unsubscribe = source.subscribeMap("Karka-han", changed);
    expect(source.getMapOccupancy("Karka-han")).toBeDefined();
    expect(harness.fetchPresence).toHaveBeenCalledTimes(1);
    releaseRows();
    await Promise.resolve();
    const animationFrame = vi.spyOn(window, "requestAnimationFrame");
    await harness.receive(
      createPresenceDelta(
        ...Array.from({ length: 1000 }, (_, index) =>
          createOnlinePresence({
            lastSeen: index,
            location: { map: "Karka-han", x: index % 32, y: index % 24 },
          }),
        ),
      ),
    );
    expect(changed).not.toHaveBeenCalled();
    expect(animationFrame).not.toHaveBeenCalled();
    expect(source.getMapOccupancy("Karka-han")).toBeDefined();
    await harness.receive(
      createPresenceDelta(createOnlinePresence({ location: { map: "Ithan" } })),
    );
    await waitFor(() => expect(changed).toHaveBeenCalledOnce());
    expect(source.getMapOccupancy("Karka-han")).toBeUndefined();
    unsubscribe();
    release();
  });

  it("hydrates a previously passive scope once and stops work when its last consumer leaves", async () => {
    const harness = createOnlinePlayersTest();
    getSocket().connect();
    harness.open();
    await harness.join(["guild-1"], createPresencePolicy());
    const source = getPlayersPresenceSource(getSocket(), "guild-1", "alpha");
    const releasePassive = source.subscribeChanges(() => {}, false);
    expect(harness.fetchPresence).not.toHaveBeenCalled();
    const releaseFirst = source.retain();
    const releaseSecond = source.retain();
    await source.refresh();
    expect(harness.fetchPresence).toHaveBeenCalledTimes(1);
    expect(source.getMapOccupancy("Karka-han")).toBeDefined();
    releasePassive();
    releaseFirst();
    releaseSecond();
    await Promise.resolve();
    expect(source.getMapOccupancy("Karka-han")).toBeUndefined();
    const animationFrame = vi.spyOn(window, "requestAnimationFrame");
    await harness.receive(
      createPresenceDelta(createOnlinePresence({ location: { map: "Ithan" } })),
    );
    expect(animationFrame).not.toHaveBeenCalled();
    expect(source.getMapOccupancy("Ithan")).toBeUndefined();
    const releaseAgain = source.retain();
    await source.refresh();
    expect(harness.fetchPresence).toHaveBeenCalledTimes(2);
    expect(source.getMapOccupancy("Karka-han")).toBeDefined();
    releaseAgain();
  });

  it("ignores an abandoned snapshot after the same scope is retained again", async () => {
    const harness = createOnlinePlayersTest();
    getSocket().connect();
    harness.open();
    await harness.join(["guild-1"], createPresencePolicy());
    const old = Promise.withResolvers<PresenceSnapshotData>();
    harness.fetchPresence.mockReturnValueOnce(old.promise);
    const source = getPlayersPresenceSource(getSocket(), "guild-1", "alpha");
    const releaseOld = source.retain();
    await waitFor(() => expect(harness.fetchPresence).toHaveBeenCalledTimes(1));
    releaseOld();
    await Promise.resolve();
    harness.fetchPresence.mockResolvedValue(
      createPresenceSnapshot([
        createOnlinePresence({ location: { map: "Ithan" } }),
      ]),
    );
    const releaseNew = source.retain();
    await source.refresh();
    expect(source.getMapOccupancy("Ithan")).toBeDefined();
    old.resolve(createPresenceSnapshot());
    await Promise.resolve();
    expect(source.getMapOccupancy("Karka-han")).toBeUndefined();
    expect(source.getMapOccupancy("Ithan")).toBeDefined();
    releaseNew();
  });
});
