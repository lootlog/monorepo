import { orderBy, uniqBy } from "es-toolkit";
import {
  type EquipmentSet,
  encodeEquipmentSet,
} from "@lootlog/domain/equipment-set";
import type { ItemUpgrade } from "@lootlog/domain/item-upgrade";
import type { BuildSlotId } from "./build-pool";
import type { Scored } from "./build-duel";

export type SlotGene = {
  readonly itemId: number;
  readonly upgrade: ItemUpgrade | undefined;
  readonly legendary: string | undefined;
};

export type CombinationSearch = {
  readonly start: Scored;
  readonly genes: ReadonlyMap<BuildSlotId, readonly SlotGene[]>;
  readonly wear: (
    set: EquipmentSet,
    slotId: BuildSlotId,
    gene: SlotGene,
  ) => EquipmentSet | null;
  readonly isWearable: (set: EquipmentSet) => boolean;
  readonly score: (sets: readonly EquipmentSet[]) => Promise<Scored[]>;
  readonly legendaryOf: (itemId: number | undefined) => string | undefined;
  readonly random: () => number;
};

const POPULATION = 8;

const CHILDREN = 24;

const MAX_ATTEMPTS = CHILDREN * 6;

const GENERATIONS = 10;

const STALE_GENERATIONS = 3;

const MAX_MUTATED_SLOTS = 3;

const CROSSOVER_SHARE = 0.4;

const LEGENDARY_SWAP_SHARE = 0.3;

const RANK_DECAY = 0.6;

const TOURNAMENT = 2;

const LINKED_SLOTS: Partial<Record<BuildSlotId, BuildSlotId>> = {
  weapon: "secondary",
  secondary: "weapon",
};

const ranked = (contenders: readonly Scored[]) =>
  orderBy(contenders, [({ score }) => score.score], ["desc"]);

const geneKey = ({ itemId, upgrade }: SlotGene) =>
  `${itemId}|${JSON.stringify(upgrade ?? null)}`;

export const slotGenes = (
  slotId: BuildSlotId,
  variants: readonly Scored[],
  options: number,
  legendaryOf: (itemId: number | undefined) => string | undefined,
): SlotGene[] => {
  const genes = uniqBy(
    ranked(variants).flatMap(({ set }) => {
      const itemId = set.items[slotId];

      return itemId === undefined
        ? []
        : [
            {
              itemId,
              upgrade: set.upgrades[slotId],
              legendary: legendaryOf(itemId),
            },
          ];
    }),
    geneKey,
  );

  const leaders = genes.slice(0, options);

  const perLegendary = uniqBy(genes, ({ legendary }) => legendary ?? "");

  return uniqBy([...leaders, ...perLegendary], geneKey);
};

const combinationOperators = ({
  genes,
  wear,
  legendaryOf,
  random,
}: Pick<CombinationSearch, "genes" | "wear" | "legendaryOf" | "random">) => {
  const slots = [...genes.keys()].filter(
    (slotId) => (genes.get(slotId)?.length ?? 0) > 1,
  );

  const shuffledSlots = () =>
    orderBy(
      slots.map((slotId) => ({ slotId, order: random() })),
      [({ order }) => order],
      ["asc"],
    ).map(({ slotId }) => slotId);

  const pickIndex = (length: number) =>
    Math.min(length - 1, Math.floor(random() * length));

  const geneOf = (set: EquipmentSet, slotId: BuildSlotId) => ({
    itemId: set.items[slotId],
    upgrade: set.upgrades[slotId],
  });

  const isWorn = (set: EquipmentSet, slotId: BuildSlotId, gene: SlotGene) => {
    const worn = geneOf(set, slotId);

    return (
      worn.itemId === gene.itemId &&
      JSON.stringify(worn.upgrade ?? null) ===
        JSON.stringify(gene.upgrade ?? null)
    );
  };

  const rankedGene = (candidates: readonly SlotGene[]) => {
    let chosen = candidates[0];
    let weight = 1;
    let total = 0;

    for (const candidate of candidates) {
      total += weight;

      if (random() * total < weight) chosen = candidate;

      weight *= RANK_DECAY;
    }

    return chosen;
  };

  const mutated = (set: EquipmentSet, count: number) => {
    let child: EquipmentSet | null = set;

    for (const slotId of shuffledSlots().slice(0, count)) {
      const options = (genes.get(slotId) ?? []).filter(
        (gene) => child !== null && !isWorn(child, slotId, gene),
      );

      const gene = rankedGene(options);

      child = child && gene ? wear(child, slotId, gene) : null;
    }

    return child;
  };

  const bestWith = (
    slotId: BuildSlotId,
    legendary: string | undefined,
    set: EquipmentSet,
  ) =>
    (genes.get(slotId) ?? []).find(
      (gene) => gene.legendary === legendary && !isWorn(set, slotId, gene),
    );

  const legendarySwapped = (set: EquipmentSet) => {
    const [first, second] = shuffledSlots();

    if (!first || !second) return null;

    const firstLegendary = legendaryOf(set.items[first]);
    const secondLegendary = legendaryOf(set.items[second]);

    if (firstLegendary === secondLegendary) return null;

    const intoFirst = bestWith(first, secondLegendary, set);
    const intoSecond = bestWith(second, firstLegendary, set);

    if (!intoFirst || !intoSecond) return null;

    const swapped = wear(set, first, intoFirst);

    return swapped && wear(swapped, second, intoSecond);
  };

  const crossed = (mother: EquipmentSet, father: EquipmentSet) => {
    let child: EquipmentSet | null = mother;
    const taken = new Set<BuildSlotId>();

    for (const slotId of slots) {
      if (taken.has(slotId) || random() < 0.5) continue;

      const linked = LINKED_SLOTS[slotId];

      for (const part of linked ? [slotId, linked] : [slotId]) {
        taken.add(part);

        const { itemId, upgrade } = geneOf(father, part);

        child =
          child && itemId !== undefined
            ? wear(child, part, {
                itemId,
                upgrade,
                legendary: legendaryOf(itemId),
              })
            : child;
      }
    }

    return child;
  };

  return { mutated, crossed, legendarySwapped, pickIndex, slots };
};

export const searchCombinations = async ({
  start,
  genes,
  wear,
  isWearable,
  score,
  legendaryOf,
  random,
}: CombinationSearch): Promise<readonly Scored[]> => {
  const { mutated, crossed, legendarySwapped, pickIndex, slots } =
    combinationOperators({ genes, wear, legendaryOf, random });

  if (slots.length < 2) return [];

  const tournament = (population: readonly Scored[]) =>
    ranked(
      Array.from(
        { length: TOURNAMENT },
        () => population[pickIndex(population.length)] ?? start,
      ),
    )[0] ?? start;

  const breed = (population: readonly Scored[]) => {
    const parent = tournament(population).set;
    const roll = random();

    const base =
      roll < CROSSOVER_SHARE && population.length > 1
        ? crossed(parent, tournament(population).set)
        : parent;

    return (
      base &&
      (roll >= CROSSOVER_SHARE && roll < CROSSOVER_SHARE + LEGENDARY_SWAP_SHARE
        ? legendarySwapped(base)
        : mutated(base, 1 + pickIndex(MAX_MUTATED_SLOTS)))
    );
  };

  const seen = new Set([encodeEquipmentSet(start.set)]);

  let population: readonly Scored[] = [start];
  let stale = 0;

  for (
    let generation = 0;
    generation < GENERATIONS && stale < STALE_GENERATIONS;
    generation += 1
  ) {
    const children = new Map<string, EquipmentSet>();

    for (
      let attempt = 0;
      attempt < MAX_ATTEMPTS && children.size < CHILDREN;
      attempt += 1
    ) {
      const child = breed(population);

      if (!child || !isWearable(child)) continue;

      const key = encodeEquipmentSet(child);

      if (seen.has(key)) continue;

      children.set(key, child);
    }

    if (children.size === 0) break;

    const leader = population[0]?.score.score ?? Number.NEGATIVE_INFINITY;

    const candidates = [...children.values()];

    for (const candidate of candidates) seen.add(encodeEquipmentSet(candidate));

    population = ranked([...population, ...(await score(candidates))]).slice(
      0,
      POPULATION,
    );

    stale = (population[0]?.score.score ?? 0) > leader ? 0 : stale + 1;
  }

  return population.filter(({ set }) => set !== start.set);
};
