import { getReadyRoomsQueryKey } from "@/features/party-finder/ready-room-cache";
import { readReadyRoomCache } from "@/features/party-finder/hooks/use-ready-rooms";
import { seedRuntimeOthers } from "@/test/runtime-other-fixtures";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCharacterTooltipCatchingGuildsStore } from "@/store/character-tooltip-catching-guilds.store";
import { useChatStore } from "@/store/chat.store";
import { useGlobalStore } from "@/store/global.store";
import { useNotificationsStore } from "@/store/notifications.store";
import { useNpcDetectorStore } from "@/store/npc-detector.store";
import { useOthersStore } from "@/store/others.store";
import { useNpcsStore } from "@/store/npcs.store";
import { queryClient } from "@/lib/query-client";
import { resetTransientRuntimeState } from "./runtime-state";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(fixedNow);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("resetTransientRuntimeState", () => {
  beforeEach(() => {
    resetTransientRuntimeState();
  });

  it("clears transient account, game, tooltip, notification and ready-room state", () => {
    useGlobalStore.setState({
      gameState: { gameInitialized: true },
      socketState: { connected: true, joined: true, joinedGuilds: ["guild"] },
    });
    useNpcDetectorStore.setState({
      npcs: [
        {
          id: 1,
          nick: "NPC",
          icon: "npc.gif",
          lvl: 200,
          prof: "w",
          type: 2,
          wt: 80,
          x: 1,
          y: 2,
          location: "Ithan",
          notificationSentAt: null,
        },
      ],
    });
    seedRuntimeOthers({
      "1": {
        d: {
          id: "1",
          nick: "Other",
          account: 1,
          icon: "other.gif",
          lvl: 200,
          prof: "w",
          x: 1,
          y: 2,
        },
      },
    });
    useNpcsStore.setState({
      npcsById: {
        1: {
          id: 1,
          name: "NPC",
          icon: "npc.gif",
          level: 200,
          profession: "w",
          type: 2,
          weight: 80,
          templateId: 1,
          x: 1,
          y: 2,
        },
      },
    });
    useNotificationsStore.setState({
      notifications: [
        {
          notificationId: "notification",
          discordId: "discord-1",
          guildId: "guild",
          world: "fobos",
          createdAt: "2026-01-01T00:00:00.000Z",
          message: "Hello",
          servers: ["guild"],
          listKey: "notification",
          recentReportIds: ["notification"],
          reportCountByGuildId: {},
          receivedAtMs: fixedNow.getTime(),
        },
      ],
    });
    queryClient.setQueryData(getReadyRoomsQueryKey(), {
      projections: {},
      listAppliedAt: null,
      roomVersions: {
        room: {
          observedAtMs: fixedNow.getTime(),
          observedSequence: 1,
          presence: "REMOVED",
          revision: 1,
        },
      },
    });
    useCharacterTooltipCatchingGuildsStore.setState({
      entriesByKey: {
        character: {
          guilds: [],
          lastAccessedAt: fixedNow.getTime(),
          status: "success",
        },
      },
    });
    useChatStore.getState().setReplyDraft({
      guildId: "guild",
      message: "message",
      messageId: "message-id",
      senderNick: "Hero",
      type: "NORMAL",
    });

    resetTransientRuntimeState();

    expect(useGlobalStore.getState().gameState.gameInitialized).toBe(false);
    expect(useGlobalStore.getState().socketState).toEqual({
      connected: false,
      joined: false,
      joinedGuilds: [],
    });
    expect(useNpcDetectorStore.getState().npcs).toEqual([]);
    expect(useOthersStore.getState().othersById).toEqual({});
    expect(useNpcsStore.getState().npcsById).toEqual({});
    expect(useNotificationsStore.getState().notifications).toEqual([]);
    expect(useChatStore.getState().replyDraftsByGuild).toEqual({});
    expect(readReadyRoomCache(queryClient).roomVersions).toEqual({});
    expect(
      useCharacterTooltipCatchingGuildsStore.getState().entriesByKey,
    ).toEqual({});
  });
});
