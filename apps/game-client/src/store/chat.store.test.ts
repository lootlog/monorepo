import { storageKey } from "@/lib/storage-key";
import { beforeEach, describe, expect, it } from "vitest";
import {
  getSelectedChatGuildId,
  useChatStore,
  type ChatReplyDraft,
} from "./chat.store";

beforeEach(() => useChatStore.setState(useChatStore.getInitialState(), true));

const reply = (guildId: string): ChatReplyDraft => ({
  guildId,
  messageId: "message",
  message: "Help",
  senderNick: "Player",
  type: "NOTIFICATION",
});

describe("organization composer state", () => {
  it("routes reply focus through the per-character top selector", () => {
    expect(getSelectedChatGuildId()).toBe("");
    useChatStore.getState().setCommandGuildId("command-target");
    useChatStore.getState().setReplyDraft(reply("reply-organization"));
    expect(getSelectedChatGuildId()).toBe("reply-organization");
    expect(useChatStore.getState().commandGuildId).toBe("command-target");
  });
  it("keeps independent drafts and replies through presentation changes and clears only the submitted reply", () => {
    const state = useChatStore.getState();
    state.setDraft("a", "First draft");
    state.setReplyDraft(reply("a"));
    state.setDraft("b", "Second draft");
    state.setReplyDraft(reply("b"));
    state.toggleFiltersVisible();
    state.clearReplyDraft("a");
    expect(useChatStore.getState().draftsByGuild).toEqual({
      a: "First draft",
      b: "Second draft",
    });
    expect(useChatStore.getState().replyDraftsByGuild.a).toBeUndefined();
    expect(useChatStore.getState().replyDraftsByGuild.b).toEqual(reply("b"));
  });
});

it("migrates the saved filter once while retaining preferences, then persists later selections", async () => {
  const name = storageKey("ll:chat:state");
  localStorage.setItem(
    name,
    JSON.stringify({
      version: 1,
      state: {
        chatFilter: "normal",
        isNotificationEnabled: false,
        commandGuildId: "a",
      },
    }),
  );
  await useChatStore.persist.rehydrate();
  expect(useChatStore.getState().chatFilter).toBe("all");
  expect(useChatStore.getState().commandGuildId).toBe("a");
  useChatStore.getState().setDraft("a", "Keep this draft");
  useChatStore.getState().setChatFilter("reports");
  await useChatStore.persist.rehydrate();
  expect(useChatStore.getState().chatFilter).toBe("reports");
  expect(useChatStore.getState().draftsByGuild.a).toBe("Keep this draft");
  localStorage.removeItem(name);
});

it.each(["npc", "party"])(
  "maps a stored %s filter to the reports tab that replaced it",
  async (stored) => {
    const name = storageKey("ll:chat:state");
    localStorage.setItem(
      name,
      JSON.stringify({ version: 2, state: { chatFilter: stored } }),
    );
    await useChatStore.persist.rehydrate();
    expect(useChatStore.getState().chatFilter).toBe("reports");
    localStorage.removeItem(name);
  },
);

it("shows filters by default and persists toggling them off and on", async () => {
  expect(useChatStore.getState().filtersVisible).toBe(true);
  useChatStore.getState().setChatFilter("reports");
  useChatStore.getState().toggleFiltersVisible();
  await useChatStore.persist.rehydrate();
  expect(useChatStore.getState().filtersVisible).toBe(false);
  expect(
    JSON.parse(localStorage.getItem(storageKey("ll:chat:state")) ?? "null")
      .state.filtersVisible,
  ).toBe(false);
  expect(useChatStore.getState().chatFilter).toBe("all");
  useChatStore.getState().toggleFiltersVisible();
  await useChatStore.persist.rehydrate();
  expect(useChatStore.getState().filtersVisible).toBe(true);
});
