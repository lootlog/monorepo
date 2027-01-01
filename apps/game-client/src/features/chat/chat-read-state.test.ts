import {
  getCurrentChatMessages,
  groupDuplicateChatMessages,
  getMessagesForSelectedGuild,
  getReadChatMessageIds,
} from "./chat.helpers";
import { describe, expect, it } from "vitest";
import { createChatMessage } from "@/test/chat-fixtures";
import {
  getChatUnreadSummary,
  markChatMessagesRead,
  receiveChatMessage,
  reconcileChatReadState,
} from "./chat-read-state";
import { NpcTypeEnum } from "@lootlog/schema/npc-type";

describe("chat read state", () => {
  it("only marks actually displayed messages read and ignores a redelivered read message", () => {
    const first = createChatMessage({ id: "first" });
    const second = createChatMessage({ id: "second", type: "NOTIFICATION" });

    const received = reconcileChatReadState(
      receiveChatMessage(receiveChatMessage({}, first), second),
      {
        allowedGuildIds: new Set([first.guildId]),
        failedGuildIds: new Set(),
        hiddenNpcTypes: new Set(),
        messagesByGuildId: { [first.guildId]: [second, first] },
        hasAttention: (_, message) => message.id === second.id,
      },
    );

    const read = markChatMessagesRead(received, [first.id]);
    expect(getChatUnreadSummary(read, first.guildId).ids).toEqual(
      new Set([second.id]),
    );
    expect(getChatUnreadSummary(read, first.guildId).attention).toBe(1);
    expect(receiveChatMessage(read, first)).toBe(read);
  });

  it("clears older conversations at the bottom without clearing reports or another organization", () => {
    const older = createChatMessage({ id: "older", message: "Earlier" });
    const latest = createChatMessage({ id: "latest", message: "Later" });
    const report = createChatMessage({ id: "report", type: "NPC" });
    const other = createChatMessage({ id: "other", guildId: "other" });
    const cache = { [older.guildId]: [older, report, latest], other: [other] };
    const state = Object.values(cache).flat().reduce(receiveChatMessage, {});
    const { groups } = getCurrentChatMessages(cache, older.guildId, "normal");

    const scrolled = markChatMessagesRead(
      state,
      getReadChatMessageIds(groups, [older.id], false),
    );

    expect(getChatUnreadSummary(scrolled, older.guildId).ids).toEqual(
      new Set(["latest", "report"]),
    );

    const read = markChatMessagesRead(
      state,
      getReadChatMessageIds(groups, [latest.id], true),
    );

    expect(getChatUnreadSummary(read, "all").ids).toEqual(
      new Set(["report", "other"]),
    );
  });

  it("removes unread metadata when history is deleted or evicted", () => {
    const message = createChatMessage();
    const state = receiveChatMessage({}, message);

    const remaining = reconcileChatReadState(state, {
      allowedGuildIds: new Set([message.guildId]),
      failedGuildIds: new Set(),
      hiddenNpcTypes: new Set(),
      messagesByGuildId: {
        [message.guildId]: [createChatMessage({ id: "older" })],
      },
      hasAttention: () => true,
    });

    expect(getChatUnreadSummary(remaining, "all").ids.size).toBe(0);
  });

  it("drops unread entries for NPC ranks hidden after the message was received", () => {
    const titan = createChatMessage({
      id: "titan",
      type: "NPC",
      npc: {
        id: 10,
        name: "Titan",
        icon: "npc.png",
        x: 1,
        y: 2,
        hpp: 100,
        location: "Cave",
        lvl: 300,
        prof: "m",
        type: 5,
        wt: 100,
      },
    });

    const state = receiveChatMessage({}, titan);

    const reconcile = (hiddenNpcTypes: ReadonlySet<NpcTypeEnum>) =>
      getChatUnreadSummary(
        reconcileChatReadState(state, {
          allowedGuildIds: new Set([titan.guildId]),
          failedGuildIds: new Set(),
          hiddenNpcTypes,
          messagesByGuildId: { [titan.guildId]: [titan] },
          hasAttention: () => false,
        }),
        titan.guildId,
      );

    expect(reconcile(new Set()).reports).toBe(true);
    expect(reconcile(new Set([NpcTypeEnum.TITAN])).reports).toBe(false);
  });

  it("bounds received metadata per organization to the retained history", () => {
    let state = receiveChatMessage({}, createChatMessage({ guildId: "other" }));

    for (let index = 0; index < 301; index++) {
      state = receiveChatMessage(
        state,
        createChatMessage({ id: String(index) }),
      );
    }

    expect(state["guild-1"]).toHaveLength(300);
    expect(state["other"]).toHaveLength(1);
    expect(getChatUnreadSummary(state, "guild-1").ids.has("0")).toBe(false);
  });
  it("marks all accessible copies read when their representative is viewed in All", () => {
    const first = createChatMessage({ id: "a", guildId: "a" });

    const copy = createChatMessage({
      id: "b",
      guildId: "b",
      timestamp: new Date(Date.parse(first.timestamp) + 100).toISOString(),
    });

    const hiddenCopy = createChatMessage({ id: "hidden", guildId: "hidden" });

    const received = receiveChatMessage(
      receiveChatMessage(receiveChatMessage({}, first), copy),
      hiddenCopy,
    );

    const groups = groupDuplicateChatMessages(
      getMessagesForSelectedGuild({ a: [first], b: [copy] }, "all"),
    );

    const read = markChatMessagesRead(
      received,
      getReadChatMessageIds(groups, [first.id]),
    );

    expect(groups).toHaveLength(1);
    expect(getChatUnreadSummary(read, "a").ids.size).toBe(0);
    expect(getChatUnreadSummary(read, "b").ids.size).toBe(0);
    expect(getChatUnreadSummary(read, "hidden").ids.has(hiddenCopy.id)).toBe(
      true,
    );
  });

  it("does not mark copies in another organization read from a single-organization view", () => {
    const first = createChatMessage({ id: "a", guildId: "a" });
    const copy = createChatMessage({ id: "b", guildId: "b" });

    const received = receiveChatMessage(receiveChatMessage({}, first), copy);

    const groups = groupDuplicateChatMessages(
      getMessagesForSelectedGuild({ a: [first], b: [copy] }, "a"),
    );

    const read = markChatMessagesRead(
      received,
      getReadChatMessageIds(groups, [first.id]),
    );

    expect(getChatUnreadSummary(read, "a").ids.size).toBe(0);
    expect(getChatUnreadSummary(read, "b").ids.has(copy.id)).toBe(true);
  });
});

it("does not create unread badges for retired gathering messages", () => {
  expect(
    receiveChatMessage({}, createChatMessage({ type: "PARTY_GATHERING" })),
  ).toEqual({});
});
