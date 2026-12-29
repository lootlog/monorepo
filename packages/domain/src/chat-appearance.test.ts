import { expect, it } from "bun:test";
import { CHAT_APPEARANCE_COMPACT_PRESET } from "@lootlog/schema/chat-appearance";
import { mergeChatAppearanceSettings } from "./chat-appearance.js";

it("clamps numeric patches and preserves omitted flags", () => {
  expect(
    mergeChatAppearanceSettings(CHAT_APPEARANCE_COMPACT_PRESET, {
      fontScalePercent: 1_000,
      messageGapPx: -5,
    }),
  ).toEqual({
    ...CHAT_APPEARANCE_COMPACT_PRESET,
    fontScalePercent: 150,
    messageGapPx: 0,
  });
});
