import type { CharacterAuraResponseDto } from "@lootlog/client/main";
import { describe, expect, it } from "vitest";
import type { RuntimeOther } from "@/lib/margonem-runtime/runtime.types";
import { HERO_AURA_KEY } from "./character-aura-renderer";
import {
  characterAuraKey,
  indexCharacterAuras,
} from "./character-aura-targets";

const other = (characterId: string, accountId: string): RuntimeOther => ({
  accountId,
  characterId,
  icon: "",
  level: 1,
  name: characterId,
  profession: "w",
});

const hero = { accountId: "1", characterId: "10", gameVersion: "pl" as const };

describe("indexCharacterAuras", () => {
  it("draws an aura only on the listed character of this game version, not on others of its account", () => {
    const { byCharacter } = indexCharacterAuras(
      [
        {
          gameVersion: "pl",
          gameAccountId: "7",
          characterId: "a",
          auraId: "frost",
        },
        {
          gameVersion: "en",
          gameAccountId: "7",
          characterId: "b",
          auraId: "void",
        },
      ],
      hero,
      null,
    );

    const targets = byCharacter({
      a: other("a", "7"),
      b: other("b", "7"),
      c: other("a", "8"),
    });

    expect(targets).toEqual(new Map([["a", "frost"]]));
  });

  it("follows the hero's own choice before the list catches up", () => {
    const listed: CharacterAuraResponseDto[] = [
      {
        gameVersion: "pl",
        gameAccountId: "1",
        characterId: "10",
        auraId: "frost",
      },
    ];

    const removed = indexCharacterAuras(listed, hero, null);

    expect(removed.byCharacter({}).size).toBe(0);
    expect(removed.byKey.has(characterAuraKey(hero))).toBe(false);

    const changed = indexCharacterAuras(listed, hero, "sakura");

    expect(changed.byCharacter({}).get(HERO_AURA_KEY)).toBe("sakura");
    expect(changed.byKey.get(characterAuraKey(hero))).toBe("sakura");
  });
});
