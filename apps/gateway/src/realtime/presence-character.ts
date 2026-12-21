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
    characterLevel: character.lvl,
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
  const joined = session.character;
  const reported = data.character;

  if (!joined) return reported;

  if (
    !reported ||
    reported.world !== joined.world ||
    reported.accountId !== joined.accountId ||
    reported.characterId !== joined.characterId ||
    reported.lvl === joined.lvl
  )
    return joined;

  return { ...joined, lvl: reported.lvl };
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
