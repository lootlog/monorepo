import { expect, test } from "bun:test";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import { MEMBER_LAST_DISCORD_STATUS } from "./member-discord-status.js";
import { findMemberWithRoles } from "./member.repository.js";
import { createSyncBoundary } from "./member-sync.operations.fixtures.js";

test("removal retries without another Discord request and reactivation publishes a real change", async () => {
  const boundary = await createSyncBoundary();

  try {
    await boundary.refresh();
    boundary.events.length = 0;
    boundary.state.error = new ResourceNotFoundError("Member not found");
    boundary.state.failDelivery = true;
    await expect(boundary.refresh()).rejects.toThrow();

    const removed = await boundary.run(
      findMemberWithRoles(boundary.database, "discord-1", "guild-1"),
    );

    expect(removed).toMatchObject({
      active: false,
      roles: [],
      lastDiscordStatus: MEMBER_LAST_DISCORD_STATUS.NOT_FOUND,
    });
    expect(await boundary.pending()).toMatchObject([
      { permissionsChanged: true },
    ]);

    boundary.events.length = 0;
    boundary.invalidated.length = 0;
    boundary.state.failDelivery = false;
    await boundary.run(boundary.makeDelivery().dispatchPending());
    expect(boundary.events).toEqual(["cache", "removed"]);
    expect(boundary.invalidated).toEqual(["guild-1:discord-1"]);
    boundary.events.length = 0;
    await boundary.refresh();
    expect(boundary.events).toEqual([]);

    boundary.state.error = undefined;
    const reactivated = await boundary.refresh();
    expect(reactivated.member?.active).toBe(true);
    expect(reactivated.member?.roles.map(({ id }) => id).sort()).toEqual([
      "role-1",
      "role-2",
    ]);
    expect(boundary.events).toEqual(["cache", "updated", "freshness"]);
  } finally {
    await boundary.dispose();
  }
});

test("a guild missing from Discord still publishes removal after a cache failure without replaying it", async () => {
  const boundary = await createSyncBoundary();

  try {
    await boundary.refresh();
    boundary.events.length = 0;
    boundary.state.failCache = true;

    const deactivateMissing = () =>
      boundary.run(
        boundary.removal.deactivateMembersMissingFromDiscordGuilds({
          discordId: "discord-1",
          userId: "user-1",
          activeDiscordGuildIds: ["other-guild"],
          status: MEMBER_LAST_DISCORD_STATUS.GUILD_NOT_IN_DISCORD_LIST,
        }),
      );

    await expect(deactivateMissing()).rejects.toThrow();
    expect(
      await boundary.run(
        findMemberWithRoles(boundary.database, "discord-1", "guild-1"),
      ),
    ).toMatchObject({ active: false, roles: [] });
    expect(await boundary.pending()).toMatchObject([
      { permissionsChanged: true },
    ]);

    expect(await deactivateMissing()).toBe(0);
    expect(boundary.events).toEqual([]);

    boundary.state.failCache = false;
    await boundary.run(boundary.makeDelivery().dispatchPending());
    expect(boundary.events).toEqual(["cache", "removed"]);
    expect(await boundary.pending()).toEqual([]);
  } finally {
    await boundary.dispose();
  }
});
