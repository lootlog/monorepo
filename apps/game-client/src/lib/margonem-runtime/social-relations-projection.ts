import type { GameEvent, OtherEntry } from "@lootlog/margonem/game-events";
import type {
  GameOther,
  LegacyGameOther,
  OtherHandle,
} from "@lootlog/margonem/others";
import { Option, Schema } from "effect";
import { socialRowWidth } from "./decode-game-event";
import { useGameStore } from "@/store/game.store";
import {
  getSocialScopes,
  useSocialRelationsStore,
  type PlayerRelationObservation,
} from "@/store/social-relations.store";

const rowIds = (list: readonly unknown[], width: number) => {
  const ids = [];

  for (let index = 0; index < list.length; index += width) {
    ids.push(String(list[index]));
  }

  return ids;
};

const decodeRelatedPlayer = Schema.decodeUnknownOption(
  Schema.Struct({
    relation: Schema.Number,
    clan: Schema.optional(Schema.Struct({ id: Schema.Number })),
  }),
);

const toObservation = (
  characterId: string,
  data: OtherEntry | GameOther | LegacyGameOther,
): PlayerRelationObservation | null => {
  if (!("relation" in data)) return null;

  return Option.match(decodeRelatedPlayer(data), {
    onNone: () => null,
    onSome: ({ clan, relation }) => ({
      characterId,
      clanId: clan?.id,
      relation,
    }),
  });
};

const getActiveSocialScopes = () => {
  const game = useGameStore.getState().game;

  return getSocialScopes({
    accountId: game?.hero.accountId,
    characterId: game?.hero.characterId,
    clanId: game?.hero.clan?.id,
    world: game?.world,
  });
};

const observe = (observations: readonly PlayerRelationObservation[]) => {
  const scopes = getActiveSocialScopes();

  if (!scopes || observations.length === 0) return;
  useSocialRelationsStore.getState().observePlayers(scopes, observations);
};

export function observeOthers(
  others: Readonly<Record<string, OtherEntry | OtherHandle>>,
): void {
  const observations: PlayerRelationObservation[] = [];

  for (const [characterId, other] of Object.entries(others)) {
    const observation = toObservation(
      characterId,
      "d" in other ? other.d : other,
    );

    if (observation) observations.push(observation);
  }

  observe(observations);
}

export function applySocialLists(event: GameEvent): void {
  if (!event.friends && !event.enemies && !event.clan_fr && !event.clan_en)
    return;

  const scopes = getActiveSocialScopes();

  if (!scopes) return;
  const store = useSocialRelationsStore.getState();

  if (event.friends)
    store.replaceCharacterList(
      scopes.character,
      "friends",
      rowIds(event.friends, socialRowWidth.friends),
    );

  if (event.enemies)
    store.replaceCharacterList(
      scopes.character,
      "enemies",
      rowIds(event.enemies, socialRowWidth.enemies),
    );

  if (!scopes.clan) return;

  if (event.clan_fr)
    store.replaceClanDiplomacy(
      scopes.clan,
      "ally",
      rowIds(event.clan_fr, socialRowWidth.clan_fr),
    );

  if (event.clan_en)
    store.replaceClanDiplomacy(
      scopes.clan,
      "enemy",
      rowIds(event.clan_en, socialRowWidth.clan_en),
    );
}
