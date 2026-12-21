import { orderBy } from "es-toolkit";
import type { CatalogItemDto } from "@lootlog/client/catalog";
import { itemForCharacter } from "@lootlog/domain/elastic-level";
import {
  type EquipmentSet,
  encodeEquipmentSet,
  equipItem,
  upgradeSlot,
} from "@lootlog/domain/equipment-set";
import { itemRarityRank } from "@lootlog/domain/item-rarity";
import {
  isUpgradable,
  MAX_UPGRADE_LEVEL,
  upgradeBonusOptions,
} from "@lootlog/domain/item-upgrade";
import { keepFittingSymbol, socketItemsQuery } from "@/hooks/use-socket-items";
import { wornItemsOf } from "@/hooks/use-worn-items";
import {
  allowedReferenceItem,
  BUILD_SLOTS,
  type BuildSlotId,
} from "@/lib/build-finder/build-pool";
import { rosterScorer } from "@/lib/build-finder/build-roster";
import {
  type SkillContext,
  skillMoves,
  withoutDeadSkills,
} from "@/lib/build-finder/build-skill-moves";
import {
  type ReferenceBuild,
  referenceRoster,
} from "@/lib/build-finder/reference-builds";
import { weaponDamageTypes } from "@/lib/build-finder/reference-archetypes";
import {
  type FighterProfile,
  setFighterProfile,
} from "@/lib/fight/fighter-profile";
import type { FightScorer, FightSettler } from "@/lib/fight/fight-scorer";
import { findRequirementIssues } from "@/lib/item-stat-totals";
import {
  loadSkillTree,
  spentSkillPoints,
  skillState,
  wornSkillWeapons,
} from "@/lib/skills/skill-tree";

const TRIALS = 72;

const FINAL_TRIALS = 600;

const SLOT_CHOICES = 8;

const usableAction = (profile: FighterProfile) => {
  const available = new Set(profile.tactics.actives.map((skill) => skill.id));

  return (id: number) => id < 0 || available.has(id);
};

const referenceDraftChecks = ({ tree, wornOf }: SkillContext) => {
  const usesLearnedSkills = (current: EquipmentSet) => {
    const weapons = wornSkillWeapons(wornOf(current));

    return tree.every(
      (skill) =>
        !current.skills[skill.id] ||
        !skillState(skill, current.skills, current.level, weapons).inactive,
    );
  };

  const draftProfile = (current: EquipmentSet) => {
    const worn = wornOf(current);
    const profile = setFighterProfile(current, worn, tree);

    if (
      !profile ||
      worn.size !== Object.keys(current.items).length ||
      [...worn.entries()].some(
        ([slot, entry]) =>
          entry.issues.length ||
          !allowedReferenceItem(entry.dropped) ||
          entry.upgrade.symbol !== current.upgrades[slot]?.symbol,
      )
    )
      return null;

    return profile;
  };

  return { usesLearnedSkills, draftProfile };
};

const normalizeReferenceActions = (
  repaired: EquipmentSet,
  profile: FighterProfile,
): EquipmentSet => {
  const usable = usableAction(profile);

  return {
    ...repaired,
    mastery: {
      ...repaired.mastery,
      actions: repaired.mastery.actions.filter(usable),
    },
    tactics: {
      ...repaired.tactics,
      rules: repaired.tactics.rules.filter((rule) => usable(rule.action)),
    },
  };
};

const referenceActions = (current: EquipmentSet) =>
  new Set([
    ...current.mastery.actions,
    ...current.tactics.rules.map((rule) => rule.action),
  ]);

const referenceWear =
  (
    set: EquipmentSet,
    itemsById: ReadonlyMap<number, CatalogItemDto>,
    symbols: readonly CatalogItemDto[],
  ) =>
  (base: EquipmentSet, slot: BuildSlotId, item: CatalogItemDto) => {
    const fitted = itemForCharacter(item, set.level);
    const bonuses = upgradeBonusOptions(fitted);
    const previous = set.upgrades[slot];

    const bonus =
      bonuses.find((option) => option.key === previous?.bonus) ?? bonuses[0];

    return equipItem(
      base,
      item,
      keepFittingSymbol(
        fitted,
        {
          level: isUpgradable(fitted) ? MAX_UPGRADE_LEVEL : 0,
          bonus: bonus?.key,
          symbol: previous?.symbol,
        },
        symbols,
      ),
      (id) => itemsById.get(id)?.type,
    );
  };

export const referenceCatalog = (catalog: readonly CatalogItemDto[]) => {
  const itemsById = new Map(catalog.map((item) => [item.id, item]));

  const symbols = catalog.filter((item) =>
    socketItemsQuery.ids.includes(item.id),
  );

  if (symbols.length !== socketItemsQuery.ids.length)
    throw new Error("Missing socket items in the catalog snapshot");

  const wornOf = (set: EquipmentSet) =>
    wornItemsOf({ set, itemsById, symbols });

  const checks = (
    key: string,
    tree: Awaited<ReturnType<typeof loadSkillTree>>,
  ) => {
    const { usesLearnedSkills, draftProfile } = referenceDraftChecks({
      tree,
      wornOf,
    });

    const profileOf = (current: EquipmentSet) => {
      const profile = draftProfile(current);

      if (!profile)
        throw new Error(
          `Invalid reference ${key}: ${encodeEquipmentSet(current)}`,
        );

      return profile;
    };

    return { usesLearnedSkills, profileOf };
  };

  return { itemsById, symbols, wornOf, checks };
};

export const refreshReferences = async (
  level: number,
  catalog: readonly CatalogItemDto[],
  scorer: { score: FightScorer; settle: FightSettler },
) => {
  const { itemsById, symbols, wornOf, checks } = referenceCatalog(catalog);
  const eligible = catalog.filter(allowedReferenceItem);

  const prepare = async ({ archetype, set }: ReferenceBuild) => {
    if (!set.profession || set.level !== level)
      throw new Error(`Missing reference at ${level}`);

    const key = archetype ?? set.profession;
    const tree = await loadSkillTree(set.profession);

    const { usesLearnedSkills, profileOf } = checks(key, tree);
    const choices = new Map<BuildSlotId, CatalogItemDto[]>();

    const wear = referenceWear(set, itemsById, symbols);
    let repaired = set;

    for (const [slot, entry] of wornOf(set)) {
      if (entry.upgrade.symbol !== set.upgrades[slot]?.symbol)
        repaired = upgradeSlot(repaired, slot, entry.upgrade);
    }

    for (const slot of BUILD_SLOTS) {
      const id = set.items[slot];

      if (id === undefined) continue;

      const item = itemsById.get(id);

      if (!item) throw new Error(`Missing item ${id} for ${key}`);

      const keep = allowedReferenceItem(item);

      const hand = slot === "weapon" || slot === "secondary";
      const damage = weaponDamageTypes(item.stat).join();

      const candidates = orderBy(
        eligible.filter(
          (entry) =>
            entry.id !== id &&
            entry.type === item.type &&
            (entry.lvl <= level || entry.elasticLevel) &&
            findRequirementIssues(itemForCharacter(entry, level).stat, set)
              .length === 0,
        ),
        [
          (entry) => hand && weaponDamageTypes(entry.stat).join() === damage,
          (entry) =>
            entry.lvl + ((4 - itemRarityRank(entry.rarity)) * level) / 20,
        ],
        ["desc", "desc"],
      ).slice(0, keep ? 2 : SLOT_CHOICES);

      choices.set(slot, candidates);

      if (keep) continue;

      const [first] = candidates;

      if (!first)
        throw new Error(`No replacement for ${key} ${slot} at ${level}`);

      repaired = wear(repaired, slot, first);
    }

    repaired = normalizeReferenceActions(repaired, profileOf(repaired));

    return { key, tree, profileOf, wear, choices, repaired, usesLearnedSkills };
  };

  const prepared = await Promise.all(referenceRoster(level).map(prepare));
  const opponents = prepared.map((entry) => entry.profileOf(entry.repaired));
  const [opponent] = opponents;

  if (!opponent) throw new Error(`No league at ${level}`);

  const roster = rosterScorer(opponents, scorer);

  const refresh = async ({
    key,
    tree,
    profileOf,
    usesLearnedSkills,
    wear,
    choices,
    repaired,
  }: Awaited<ReturnType<typeof prepare>>) => {
    const rank = async (
      sets: readonly EquipmentSet[],
      runs = TRIALS,
      seed = level,
    ) => {
      const results = await Promise.all(
        sets.map(async (set) => {
          const score = await roster.score(
            {
              mine: profileOf(set),
              opponent,
              names: { mine: key, opponent: "rival" },
              levelAdvantage: true,
              starter: "random",
            },
            runs,
            seed,
          );

          if (!score) throw new Error("Training interrupted");

          return { set, score };
        }),
      );

      return orderBy(results, [(result) => result.score.score], ["desc"]).map(
        (result) => result.set,
      );
    };

    let best = repaired;

    for (const [slot, candidates] of choices) {
      const alternatives = candidates
        .filter((item) => item.id !== best.items[slot])
        .map((item) => wear(best, slot, item))
        .filter(usesLearnedSkills);

      if (!alternatives.length) continue;

      const [winner] = await rank([best, ...alternatives]);

      if (winner && winner !== best) {
        best =
          (await rank([best, winner], FINAL_TRIALS, level + 1000))[0] ?? best;
      }
    }

    const context = { tree, wornOf };
    const current = withoutDeadSkills(context, best);

    const actions = referenceActions(current);
    const spent = spentSkillPoints(tree, current.skills);

    const drops = skillMoves(context, current, "drop").filter(
      ({ skillId }) => !actions.has(skillId),
    );

    const weakest = await rank(drops.map((drop) => drop.set));

    const swaps = weakest
      .slice(0, 2)
      .flatMap((drop) =>
        skillMoves(context, drop, "raise").map((move) => move.set),
      );

    const ranked = await rank(
      swaps.filter(
        (set) =>
          spentSkillPoints(tree, set.skills) === spent &&
          encodeEquipmentSet(set) !== encodeEquipmentSet(current),
      ),
    );

    const [winner = current] = await rank(
      [current, ...ranked.slice(0, 3)],
      FINAL_TRIALS,
      level + 2000,
    );

    if (
      !usesLearnedSkills(winner) ||
      ![...actions].every(usableAction(profileOf(winner)))
    )
      throw new Error(`Invalid skills for ${key} at ${level}`);

    return [key, encodeEquipmentSet(winner)] as const;
  };

  return Object.fromEntries(await Promise.all(prepared.map(refresh)));
};
