import { describe, expect, it } from "vitest";
import { resolveDialogLootNpcLevel } from "./resolve-dialog-loot-npc-level";

describe("resolveDialogLootNpcLevel", () => {
  it("uses the configured level for a mine", () => {
    expect(
      resolveDialogLootNpcLevel({ npcName: "Pokaźne Złoże", npcLevel: 0 }),
    ).toBe(43);
  });

  it("preserves a positive level reported by Margonem", () => {
    expect(
      resolveDialogLootNpcLevel({
        npcName: "Zamrożony czarodziej",
        npcLevel: 299,
      }),
    ).toBe(299);
  });

  it("does not infer a level for an unknown dialog npc", () => {
    expect(
      resolveDialogLootNpcLevel({
        npcName: "Nieznany dialog",
        npcLevel: 0,
      }),
    ).toBe(0);
  });
});
