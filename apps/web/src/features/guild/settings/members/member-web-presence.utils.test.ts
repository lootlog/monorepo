import { describe, expect, it } from "vitest";
import { mapMemberWebPresenceByDiscordId } from "@/lib/web-presence";

describe("member web presence utils", () => {
  it("maps web sessions by Discord ID and skips empty entries", () => {
    const mapped = mapMemberWebPresenceByDiscordId({
      "discord-1": [{ sessionId: "session-1" }, { sessionId: "session-2" }],
      "discord-2": [],
    });

    expect(mapped.get("discord-1")).toEqual(
      new Set(["session-1", "session-2"]),
    );
    expect(mapped.has("discord-2")).toBe(false);
  });
});
