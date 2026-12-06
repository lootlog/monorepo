import type { CharacterAurasResponseDto } from "@lootlog/client/main";
import {
  CharacterAuraIdSchema,
  type CharacterAurasChanged,
} from "@lootlog/schema/character-aura";
import { Schema } from "effect";
import { GameVersion } from "@lootlog/schema/game-version";
import { characterAuraKey } from "./character-aura-targets";

const isCharacterAuraId = Schema.is(CharacterAuraIdSchema);

export function applyCharacterAuraChanges(
  list: CharacterAurasResponseDto | undefined,
  change: CharacterAurasChanged,
): CharacterAurasResponseDto | undefined {
  if (!list) return list;

  const key = (aura: {
    gameVersion: GameVersion;
    gameAccountId: string;
    characterId: string;
  }) =>
    `${aura.gameVersion}:${characterAuraKey({
      accountId: aura.gameAccountId,
      characterId: aura.characterId,
    })}`;

  const byKey = new Map(list.auras.map((aura) => [key(aura), aura]));

  for (const {
    gameVersion = GameVersion.PL,
    gameAccountId,
    characterId,
    auraId,
  } of change.auras) {
    const changed = { gameVersion, gameAccountId, characterId };

    if (isCharacterAuraId(auraId))
      byKey.set(key(changed), { ...changed, auraId });
    else byKey.delete(key(changed));
  }

  return { auras: [...byKey.values()] };
}
