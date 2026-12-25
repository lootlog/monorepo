// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { MessageType } from "@/api/chat.api";
import type { GameNpcWithLocation } from "@/store/npc-detector.store";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import {
  buildNpcChatMessagePayload,
  buildNpcNotificationPayload,
  resolveNpcGatheringGuildId,
  resolveNpcNotificationRouting,
} from "./npc-notification";

beforeEach(() => setTestRuntimeGame());

const npc: GameNpcWithLocation = {
  id: 500,
  nick: "Detected npc",
  x: 12,
  y: 18,
  icon: "event-icon.gif",
  lvl: 240,
  prof: "m",
  type: 3,
  wt: 80,
  location: "Ithan",
  notificationSentAt: null,
};

describe("npc notification helpers", () => {
  it("resolves guild ids using the current world", () => {
    const routing = resolveNpcNotificationRouting({
      routingRules: [
        {
          id: "rule-1",
          minLevel: 200,
          maxLevel: 260,
          world: "luvia",
          guildIds: ["guild-1", "guild-2"],
        },
        {
          id: "rule-2",
          minLevel: 200,
          maxLevel: 260,
          world: "fobos",
          guildIds: ["guild-3"],
        },
      ],
      npcLevel: 240,
    });

    expect(routing).toEqual({
      guildIds: ["guild-1", "guild-2"],
      world: "luvia",
    });
  });

  it("gathers in the selected Lootlog only when the NPC is routed there", () => {
    const routed = ["guild-1", "guild-2"];

    expect(resolveNpcGatheringGuildId(routed, "guild-2")).toBe("guild-2");
    expect(resolveNpcGatheringGuildId(routed, "guild-3")).toBe("guild-1");
    expect(resolveNpcGatheringGuildId([], "guild-3")).toBeUndefined();
  });

  it("builds notification payloads with the resolved world", () => {
    expect(
      buildNpcNotificationPayload({
        npc,
        guildIds: ["guild-1"],
      }),
    ).toEqual({
      npc: {
        id: 500,
        hpp: 0,
        location: "Ithan",
        name: "Detected npc",
        wt: 80,
        x: 12,
        y: 18,
        lvl: 240,
        prof: "m",
        icon: "event-icon.gif",
        type: 3,
      },
      world: "luvia",
      guildIds: ["guild-1"],
    });
  });

  it("includes the current character in party gathering notifications", () => {
    expect(
      buildNpcNotificationPayload({
        npc,
        guildIds: ["guild-1"],
        isGatheringParty: true,
      }),
    ).toMatchObject({
      isGatheringParty: true,
      character: {
        accountId: "202",
        characterId: "101",
        icon: "hero.gif",
        lvl: 230,
        nick: "Tester",
        prof: "w",
      },
    });
  });

  it("builds chat payloads with current character data", () => {
    expect(
      buildNpcChatMessagePayload({
        world: "tempest",
        npc,
        guildIds: ["guild-1"],
        messageType: MessageType.NPC,
      }),
    ).toEqual({
      message: "",
      guildIds: ["guild-1"],
      type: MessageType.NPC,
      characterData: {
        nick: "Tester",
        id: 101,
        acc: 202,
        lvl: 230,
        prof: "w",
        icon: "hero.gif",
      },
      npc: {
        world: "tempest",
        x: 12,
        y: 18,
        icon: "event-icon.gif",
        id: 500,
        name: "Detected npc",
        lvl: 240,
        prof: "m",
        type: 3,
        hpp: 0,
        location: "Ithan",
        wt: 80,
      },
    });
  });
});
