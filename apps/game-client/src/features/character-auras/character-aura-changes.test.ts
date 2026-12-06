import type { CharacterAurasResponseDto } from "@lootlog/client/main";
import { describe, expect, it } from "vitest";
import { applyCharacterAuraChanges } from "./character-aura-changes";

const list: CharacterAurasResponseDto = {
  auras: [
    {
      gameVersion: "pl",
      gameAccountId: "101",
      characterId: "1",
      auraId: "frost",
    },
    {
      gameVersion: "pl",
      gameAccountId: "202",
      characterId: "2",
      auraId: "void",
    },
  ],
};

describe("applyCharacterAuraChanges", () => {
  it("shows a new aura, swaps one and removes another without touching other characters", () => {
    expect(
      applyCharacterAuraChanges(list, {
        auras: [
          { gameAccountId: "101", characterId: "1", auraId: null },
          { gameAccountId: "202", characterId: "2", auraId: "tide" },
          { gameAccountId: "202", characterId: "3", auraId: "sakura" },
        ],
      }),
    ).toEqual({
      auras: [
        {
          gameVersion: "pl",
          gameAccountId: "202",
          characterId: "2",
          auraId: "tide",
        },
        {
          gameVersion: "pl",
          gameAccountId: "202",
          characterId: "3",
          auraId: "sakura",
        },
      ],
    });
  });

  it("drops an aura this client cannot draw instead of showing a stale one", () => {
    expect(
      applyCharacterAuraChanges(list, {
        auras: [
          {
            gameAccountId: "101",
            characterId: "1",
            auraId: "from-a-newer-client",
          },
        ],
      }),
    ).toEqual({
      auras: [
        {
          gameVersion: "pl",
          gameAccountId: "202",
          characterId: "2",
          auraId: "void",
        },
      ],
    });
  });

  it("leaves an unloaded list for its first fetch", () => {
    expect(
      applyCharacterAuraChanges(undefined, {
        auras: [{ gameAccountId: "101", characterId: "1", auraId: "frost" }],
      }),
    ).toBeUndefined();
  });
});
