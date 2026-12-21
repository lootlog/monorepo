import { parseItemStatEntries } from "@lootlog/domain/item-stat";
import type { Profession } from "@lootlog/domain/equipment-set";
import type { BuildItemKind } from "./build-pool";

const ELEMENTS = ["fire", "light", "frost"] as const;

type Element = (typeof ELEMENTS)[number];

const DAMAGE_STATS = [...ELEMENTS, "poison", "wound"] as const;

export const weaponDamageTypes = (stat: string) => {
  const keys = new Set(
    parseItemStatEntries(stat)
      .filter(({ value }) => value !== "0")
      .map(({ key }) => key),
  );

  return DAMAGE_STATS.filter((key) => keys.has(key));
};

type DamageStat = (typeof DAMAGE_STATS)[number];

const dealing = (
  damage: DamageStat | "physical",
  types?: readonly string[],
): BuildItemKind => ({
  types,
  stats: damage === "physical" ? [] : [damage],
  withoutStats: DAMAGE_STATS.filter((stat) => stat !== damage),
});

const SHIELD: BuildItemKind = { types: ["SHIELD"] };

type ArchetypeDefinition = {
  readonly id: string;
  readonly profession: Profession;
  readonly weapon: BuildItemKind;
  readonly secondary: BuildItemKind | null;
};

const elemental = <Elemental extends Profession>(
  profession: Elemental,
  weaponTypes: readonly string[],
  secondary: BuildItemKind,
) =>
  ELEMENTS.map(
    (element: Element) =>
      ({
        id: `${profession}-${element}` as const,
        profession,
        weapon: {
          types: weaponTypes,
          stats: [element],
          withoutStats: ELEMENTS.filter((other) => other !== element),
        },
        secondary,
      }) as const,
  );

type BladeDamage = DamageStat | "physical";

const bladeDancer = <Main extends BladeDamage, Offhand extends BladeDamage>(
  main: Main,
  offhand: Offhand,
) =>
  ({
    id: `b-${main}-${offhand}`,
    profession: "b",
    weapon: dealing(main, ["ONE_HAND_WEAPON"]),
    secondary: dealing(offhand, ["HELP_WEAPON"]),
  }) as const;

export const REFERENCE_ARCHETYPES = [
  {
    id: "w-1h-wound-shield",
    profession: "w",
    weapon: dealing("wound", ["ONE_HAND_WEAPON"]),
    secondary: SHIELD,
  },
  {
    id: "w-15h-physical-shield",
    profession: "w",
    weapon: dealing("physical", ["ONE_AND_HALF_HAND_WEAPON"]),
    secondary: SHIELD,
  },
  {
    id: "w-2h-physical",
    profession: "w",
    weapon: dealing("physical", ["TWO_HAND_WEAPON"]),
    secondary: null,
  },
  ...elemental("p", ["ONE_HAND_WEAPON", "ONE_AND_HALF_HAND_WEAPON"], SHIELD),
  {
    id: "h-poison",
    profession: "h",
    weapon: { withoutStats: ["wound"] },
    secondary: { stats: ["poison"] },
  },
  {
    id: "h-wound",
    profession: "h",
    weapon: { stats: ["wound"], withoutStats: ["poison"] },
    secondary: { withoutStats: ["poison"] },
  },
  {
    id: "h-physical",
    profession: "h",
    weapon: { withoutStats: ["wound", "poison"] },
    secondary: { withoutStats: ["poison"] },
  },
  ...elemental("m", ["WAND_WEAPON"], {}),
  bladeDancer("wound", "wound"),
  bladeDancer("wound", "poison"),
  bladeDancer("poison", "wound"),
  bladeDancer("physical", "wound"),
  bladeDancer("physical", "poison"),
  bladeDancer("physical", "physical"),
  ...elemental("t", ["DISTANCE_WEAPON"], {}),
] as const satisfies readonly ArchetypeDefinition[];

export type ReferenceArchetype = (typeof REFERENCE_ARCHETYPES)[number];

export type ReferenceArchetypeId = ReferenceArchetype["id"];

export const findReferenceArchetype = (id: string) =>
  REFERENCE_ARCHETYPES.find((archetype) => archetype.id === id);
