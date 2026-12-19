import type { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import type { CanonicalRabbitEvent } from "@lootlog/protocol/rabbit/events";
import { Effect } from "effect";
import { describe, expect, it } from "bun:test";
import { LootShareSourceEnum as LootShareSource } from "@lootlog/schema/loot";
import type { LootAllocationPersistence } from "#src/loots/allocation/loot-allocation.repository";
import type { LootShare } from "#src/loots/loot-response.schema";
import {
  PermissionDeniedError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";
import { makeLootAllocationOperations } from "#src/loots/allocation/loot-allocation.operations";

type AuthorizedLoot = NonNullable<
  Effect.Success<ReturnType<LootAllocationPersistence["findAuthorizedLoot"]>>
>;

const authorizedLoot: AuthorizedLoot = {
  id: 42,
  lootShare: {},
  lootShareSource: LootShareSource.NONE,
  lootItems: [{ hid: "aa" }, { hid: "bb" }],
  lootPlayers: [
    { name: "Alice", characterId: 11, accountId: 7 },
    { name: "Bob", characterId: 12, accountId: 7 },
  ],
  lootNpcs: [],
  organizationLootRecords: [{ guildId: "guild-1" }],
};

const setup = (loot: AuthorizedLoot | null, visible = true) => {
  const writes: LootShare[] = [];

  const published: Array<
    CanonicalRabbitEvent<
      typeof RabbitRoutingKey.GUILDS_LOOTS_SHARE_UPDATE
    >["lootShare"]
  > = [];

  const operations = makeLootAllocationOperations({
    persistence: {
      isLootVisible: () => Effect.succeed(visible),
      findAuthorizedLoot: () => Effect.succeed(loot),
      compareAndSetChatAllocation: ({ lootShare }) => {
        writes.push(lootShare);

        return Effect.succeed(true);
      },
      findAuthorizedAllocationState: () =>
        Effect.die("Unexpected allocation state read"),
    },
    cache: { invalidateScopes: () => Effect.void },
    publisher: {
      publish: (event) => {
        published.push(event.lootShare);

        return Effect.void;
      },
    },
  });

  const confirm = (message: string) =>
    Effect.runPromise(
      operations.confirmFromChat({
        actorDiscordId: "discord-1",
        lootId: 42,
        message,
      }),
    );

  return { confirm, writes, published };
};

describe("loot allocation Effect module", () => {
  it("rejects an unauthorized allocation as a client error before any write", async () => {
    const { confirm, writes, published } = setup(null);

    await expect(confirm("allocation")).rejects.toBeInstanceOf(
      PermissionDeniedError,
    );
    expect(writes).toEqual([]);
    expect(published).toEqual([]);
  });

  it("reports a loot the actor cannot read as missing", async () => {
    const { confirm, writes } = setup(null, false);

    await expect(confirm("allocation")).rejects.toBeInstanceOf(
      ResourceNotFoundError,
    );
    expect(writes).toEqual([]);
  });

  it("accepts a chat share without any loot item and keeps the allocation", async () => {
    const { confirm, writes, published } = setup(authorizedLoot);

    expect(
      await confirm('Alice otrzymał ITEM#ff:"Rejected elsewhere"'),
    ).toEqual({});
    expect(writes).toEqual([]);
    expect(published).toEqual([]);
  });

  it("records a chat share that covers only some loot items", async () => {
    const { confirm, writes, published } = setup(authorizedLoot);

    expect(await confirm('Bob otrzymał ITEM#bb:"Item 2"')).toEqual({
      "127": ["bb"],
    });
    expect(writes).toEqual([{ "127": ["bb"] }]);
    expect(published).toEqual([{ "127": ["bb"] }]);
  });
});
