import { isCharacterLevel } from "@lootlog/domain/equipment-set";
import type { PresenceCoverageScope } from "@lootlog/protocol/rabbit/events";
import type { PublishedPresence } from "@lootlog/protocol/realtime";
import type { Basic, Precise } from "#src/realtime/presence-records";
import type { SessionData } from "#src/realtime/session";

export const coverageScope = (
  presence: Basic | Precise,
  observedAt: number,
): typeof PresenceCoverageScope.Type | undefined => {
  const { character } = presence;
  const mapId = "location" in presence ? presence.location?.mapId : undefined;
  const id = Number(character?.characterId);

  if (
    !character ||
    presence.platform !== "game" ||
    mapId === undefined ||
    !Number.isSafeInteger(id) ||
    id < 1 ||
    id > 2147483647
  )
    return;

  return {
    userId: presence.userId,
    sessionId: presence.sessionId,
    characterId: id,
    characterLevel: isCharacterLevel(character.lvl) ? character.lvl : 0,
    dropDestroyLevel:
      "location" in presence ? presence.location?.dropDestroyLevel : undefined,
    world: character.world,
    mapId,
    observedAt,
  };
};

export function publishedCharacter(
  session: SessionData,
  data: typeof PublishedPresence.Type,
) {
  const joined = session.character ?? data.character;

  if (!joined) return undefined;

  const levelFrom = (candidate: SessionData["character"]) =>
    candidate &&
    candidate.world === joined.world &&
    candidate.accountId === joined.accountId &&
    candidate.characterId === joined.characterId &&
    isCharacterLevel(candidate.lvl)
      ? candidate.lvl
      : undefined;

  const lvl =
    levelFrom(data.character) ??
    levelFrom(session.presence?.character) ??
    (isCharacterLevel(joined.lvl) ? joined.lvl : 0);

  return lvl === joined.lvl ? joined : { ...joined, lvl };
}

export function keepsPatrolPosition(
  previous: Basic | Precise | undefined,
  current: Basic | Precise,
) {
  return (
    previous &&
    !current.isAfk &&
    "location" in previous &&
    "location" in current &&
    previous.location?.mapId === current.location?.mapId &&
    previous.character?.world === current.character?.world &&
    previous.character?.characterId === current.character?.characterId
  );
}
