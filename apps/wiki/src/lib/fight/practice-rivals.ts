import { isEqual } from "es-toolkit";
import type { QueryClient } from "@tanstack/react-query";
import { DEFAULT_AI_KNOWLEDGE } from "@lootlog/domain/battle-tactics";
import {
  EMPTY_EQUIPMENT_SET,
  equipItem,
  unequipSlot,
} from "@lootlog/domain/equipment-set";
import {
  allowedReferenceItem,
  type BuildItemKind,
  loadTrainingHand,
} from "../build-finder/build-pool";
import { DEFAULT_ITEM_FILTERS } from "../build-finder/build-settings";
import {
  findReferenceArchetype,
  weaponDamageTypes,
} from "../build-finder/reference-archetypes";
import { referenceBuilds } from "../build-finder/reference-builds";
import { loadFighterProfile } from "./load-fighter-profile";
import type { FighterProfile } from "./fighter-profile";
import type { Fighters } from "./fight-run";

export type PracticeRivals = Partial<Pick<Fighters, "mine" | "opponent">>;

type PublicOpponent = Pick<FighterProfile, "profession" | "level" | "hands">;

const matchesHand = (
  kind: BuildItemKind | null,
  hand: { type: string; damage: string[] } | undefined,
) => {
  if (!kind || !hand) return !kind && !hand;

  return (
    (!kind.types || kind.types.includes(hand.type)) &&
    (!kind.stats || kind.stats.every((key) => hand.damage.includes(key))) &&
    !kind.withoutStats?.some((key) => hand.damage.includes(key))
  );
};

const representative = async (client: QueryClient, rival: PublicOpponent) => {
  const { profession, level, hands } = rival;

  const builds = referenceBuilds(profession, level);

  const match =
    hands?.weapon &&
    builds.find(({ archetype }) => {
      const definition = archetype && findReferenceArchetype(archetype);

      return (
        definition &&
        matchesHand(definition.weapon, hands.weapon) &&
        matchesHand(definition.secondary, hands.secondary)
      );
    });

  const base =
    match ?? builds.find((build) => build.archetype === null) ?? builds[0];

  const set = { ...(base?.set ?? EMPTY_EQUIPMENT_SET), profession, level };

  if (match || !hands?.weapon) return loadFighterProfile(client, set);

  const profile = base && (await loadFighterProfile(client, set));

  if (profile && isEqual(profile.hands, hands)) return profile;

  const items = await Promise.all(
    (["weapon", "secondary"] as const).map(async (slot) => {
      const hand = hands[slot];

      if (!hand) return;

      const hits = await loadTrainingHand(
        client,
        set,
        slot,
        DEFAULT_ITEM_FILTERS,
        hand.type,
      );

      const pool = hits.filter(allowedReferenceItem);

      return (
        pool.find(
          (item) => weaponDamageTypes(item.stat).join() === hand.damage.join(),
        ) ?? pool[0]
      );
    }),
  );

  let equipped = unequipSlot(unequipSlot(set, "weapon"), "secondary");

  for (const item of items) {
    if (item)
      equipped = equipItem(
        equipped,
        item,
        undefined,
        (id) => items.find((other) => other?.id === id)?.type,
      );
  }

  return items[0]
    ? loadFighterProfile(client, equipped)
    : (profile ?? loadFighterProfile(client, set));
};

export const practiceRivals = (client: QueryClient) => {
  const cache = new Map<string, ReturnType<typeof representative>>();

  const rivalFor = (learner: FighterProfile, opponent: FighterProfile) => {
    const {
      policy,
      fallback,
      knowledge = DEFAULT_AI_KNOWLEDGE,
    } = learner.tactics;

    if (policy || fallback !== "ai" || knowledge === "exact") return;

    const rival = {
      profession: opponent.profession,
      level: opponent.level,
      hands: knowledge === "archetype" ? opponent.hands : undefined,
    };

    const key = JSON.stringify(rival);
    const known = cache.get(key);

    if (known) return known;

    const loaded = representative(client, rival);

    cache.set(key, loaded);

    return loaded;
  };

  return async ({ mine, opponent }: Fighters): Promise<PracticeRivals> => {
    const [forMine, forOpponent] = await Promise.all([
      rivalFor(mine, opponent),
      rivalFor(opponent, mine),
    ]);

    return { mine: forMine ?? undefined, opponent: forOpponent ?? undefined };
  };
};
