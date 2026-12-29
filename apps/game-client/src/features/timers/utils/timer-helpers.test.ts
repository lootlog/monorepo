import { createTimerFixture } from "@/test/timer-fixtures";
import { describe, expect, it } from "vitest";
import {
  getLevelSuffix,
  getMembersWithGuilds,
  getTimerMembers,
} from "./timer-helpers";

describe("timer-helpers", () => {
  it("formats level suffixes and supports level-zero timers", () => {
    expect(getLevelSuffix(createTimerFixture().npc)).toBe(" (120w)");
    expect(
      getLevelSuffix({
        ...createTimerFixture().npc,
        lvl: 0,
      }),
    ).toBe("");
  });

  it("prefers merged members over a single member and deduplicates guild labels", () => {
    const singleMember = {
      id: 1,
      userId: "user-1",
      guildId: "guild-1",
      type: "member",
      name: "Alice",
    };

    const timer = createTimerFixture({
      member: singleMember,
      members: [
        singleMember,
        {
          id: 1,
          userId: "user-1",
          guildId: "guild-1",
          type: "member",
          name: "Later duplicate",
        },
        {
          id: 2,
          userId: "user-2",
          guildId: "guild-2",
          type: "member",
          name: "Bob",
        },
      ],
    });

    expect(getTimerMembers(timer)).toHaveLength(3);
    expect(
      getMembersWithGuilds(getTimerMembers(timer), {
        "guild-1": "Alpha",
        "guild-2": "Beta",
      }),
    ).toEqual([
      { id: 1, memberLabel: "Alice (Alpha)", characterLabel: undefined },
      { id: 2, memberLabel: "Bob (Beta)", characterLabel: undefined },
    ]);
  });
});
