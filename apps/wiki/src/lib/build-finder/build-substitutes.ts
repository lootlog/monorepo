import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { type FightScore, scoreLead } from "@/lib/fight/fight-run";
import type { FighterProfile } from "@/lib/fight/fighter-profile";
import { BUILD_SLOTS, type BuildSlotId } from "./build-pool";
import type { ReferenceArchetypeId } from "./reference-archetypes";

export type RosterOpponent = {
  readonly archetype: ReferenceArchetypeId | null;
  readonly set: EquipmentSet;
  readonly profile: FighterProfile;
};

export type BuildSubstitute = {
  readonly set: EquipmentSet;
  readonly slots: readonly BuildSlotId[];
};

export type BuildMatchup = {
  readonly archetype?: ReferenceArchetypeId | null;
  readonly opponent: EquipmentSet;
  readonly current: number;
  readonly proposed: number;
  readonly substitute: (BuildSubstitute & { readonly winRate: number }) | null;
};

const SUBSTITUTE_RUNS = 2000;

const PROVEN_LEAD = 2;

const withSlot = (
  set: EquipmentSet,
  slotId: BuildSlotId,
  from: EquipmentSet,
): EquipmentSet => {
  const { [slotId]: _item, ...items } = set.items;
  const { [slotId]: _upgrade, ...upgrades } = set.upgrades;
  const itemId = from.items[slotId];
  const upgrade = from.upgrades[slotId];

  return {
    ...set,
    items: itemId === undefined ? items : { ...items, [slotId]: itemId },
    upgrades:
      upgrade === undefined ? upgrades : { ...upgrades, [slotId]: upgrade },
  };
};

export const substituteOf = (
  base: EquipmentSet,
  tailored: EquipmentSet,
): BuildSubstitute | null => {
  const slots = BUILD_SLOTS.filter(
    (slotId) => base.items[slotId] !== tailored.items[slotId],
  );

  return slots.length > 0
    ? {
        slots,
        set: slots.reduce(
          (set, slotId) => withSlot(set, slotId, tailored),
          base,
        ),
      }
    : null;
};

export const findMatchups = async (
  roster: readonly RosterOpponent[],
  builds: { readonly worn: EquipmentSet; readonly found: EquipmentSet },
  context: {
    readonly score: (
      set: EquipmentSet,
      opponent: FighterProfile,
      runs: number,
    ) => Promise<FightScore | null>;
    readonly tailor: (opponent: FighterProfile) => Promise<EquipmentSet | null>;
    readonly onStep: (share: number) => void;
  },
): Promise<BuildMatchup[] | null> => {
  const matchups: BuildMatchup[] = [];

  for (const [
    index,
    { archetype, set: opponent, profile },
  ] of roster.entries()) {
    const tailored = await context.tailor(profile);
    const substitute = tailored && substituteOf(builds.found, tailored);

    const [current, proposed, swapped] = await Promise.all([
      context.score(builds.worn, profile, SUBSTITUTE_RUNS),
      context.score(builds.found, profile, SUBSTITUTE_RUNS),
      substitute
        ? context.score(substitute.set, profile, SUBSTITUTE_RUNS)
        : null,
    ]);

    if (!current || !proposed) return null;

    matchups.push({
      archetype,
      opponent,
      current: current.winRate,
      proposed: proposed.winRate,
      substitute:
        substitute && swapped && scoreLead(swapped, proposed) >= PROVEN_LEAD
          ? { ...substitute, winRate: swapped.winRate }
          : null,
    });

    context.onStep((index + 1) / roster.length);
  }

  return matchups;
};
