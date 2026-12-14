import {
  ArrowRightLeft,
  Droplet,
  Gauge,
  HeartPulse,
  type LucideIcon,
  Repeat,
  ScrollText,
  Shield,
  Sparkles,
  Unlink,
} from "lucide-react";
import {
  isUpgradeLevel,
  type UpgradeLevel,
} from "@lootlog/domain/item-upgrade";
import {
  CALCULABLE_LEGENDARY_BONUSES,
  type CalculableLegendaryBonus,
  isUnbindRarity,
  type UnbindRarity,
} from "@/lib/calculators";
import { isCharacterLevel } from "@lootlog/domain/equipment-set";

type Calculator = {
  id: string;
  titleKey: string;
  descriptionKey: string;
  icon: LucideIcon;
};

export const CALCULATOR_GROUPS = [
  {
    titleKey: "calculators.groups.combat",
    calculators: [
      {
        id: "defence",
        titleKey: "calculators.defence.title",
        descriptionKey: "calculators.defence.description",
        icon: Shield,
      },
      {
        id: "attack-speed",
        titleKey: "calculators.attackSpeed.title",
        descriptionKey: "calculators.attackSpeed.description",
        icon: Gauge,
      },
    ],
  },
  {
    titleKey: "calculators.groups.legendary",
    calculators: [
      {
        id: "legendary-bonus",
        titleKey: "calculators.legendary.title",
        descriptionKey: "calculators.legendary.description",
        icon: Sparkles,
      },
      {
        id: "anguish",
        titleKey: "calculators.anguish.title",
        descriptionKey: "calculators.anguish.description",
        icon: Droplet,
      },
      {
        id: "holy-touch",
        titleKey: "calculators.holyTouch.title",
        descriptionKey: "calculators.holyTouch.description",
        icon: HeartPulse,
      },
    ],
  },
  {
    titleKey: "calculators.groups.services",
    calculators: [
      {
        id: "character-transfer",
        titleKey: "calculators.transfer.title",
        descriptionKey: "calculators.transfer.description",
        icon: ArrowRightLeft,
      },
      {
        id: "unbind",
        titleKey: "calculators.unbind.title",
        descriptionKey: "calculators.unbind.description",
        icon: Unlink,
      },
      {
        id: "profession-change",
        titleKey: "calculators.profession.title",
        descriptionKey: "calculators.profession.description",
        icon: Repeat,
      },
    ],
  },
  {
    titleKey: "calculators.groups.character",
    calculators: [
      {
        id: "quest-experience",
        titleKey: "calculators.quest.title",
        descriptionKey: "calculators.quest.description",
        icon: ScrollText,
      },
    ],
  },
] as const satisfies ReadonlyArray<{
  titleKey: string;
  calculators: readonly Calculator[];
}>;

export type CalculatorId =
  (typeof CALCULATOR_GROUPS)[number]["calculators"][number]["id"];

type CalculatorEntry =
  (typeof CALCULATOR_GROUPS)[number]["calculators"][number];

const CALCULATORS = CALCULATOR_GROUPS.flatMap(
  ({ calculators }): readonly CalculatorEntry[] => calculators,
);

export const findCalculator = (id: string) =>
  CALCULATORS.find((calculator) => calculator.id === id);

export const DEFAULT_CALCULATOR: CalculatorId = "defence";

const LEGACY_CALCULATOR_IDS = new Map<string, CalculatorId>([
  ["unik-i-blok", "defence"],
  ["szybkosc-ataku", "attack-speed"],
  ["bonus-legendarny", "legendary-bonus"],
  ["krwawa-udreka", "anguish"],
  ["dotyk-aniola", "holy-touch"],
  ["przeniesienie-postaci", "character-transfer"],
  ["odwiazanie", "unbind"],
  ["zmiana-profesji", "profession-change"],
  ["doswiadczenie-z-questa", "quest-experience"],
]);

export const readCalculatorId = (value: string): CalculatorId | undefined =>
  findCalculator(value)?.id ?? LEGACY_CALCULATOR_IDS.get(value);

export type CalculatorPrefill = {
  bonus?: CalculableLegendaryBonus;
  level?: number;
  upgrade?: UpgradeLevel;
  rarity?: UnbindRarity;
};

export type CalculatorSearch = CalculatorPrefill & {
  calculator?: CalculatorId;
};

const isCalculableBonus = (value: unknown): value is CalculableLegendaryBonus =>
  CALCULABLE_LEGENDARY_BONUSES.some((bonus) => bonus === value);

export const validateCalculatorPrefill = (search: {
  bonus?: unknown;
  level?: unknown;
  upgrade?: unknown;
  rarity?: unknown;
}): CalculatorPrefill => {
  const level = Number(search.level);
  const upgrade = Number(search.upgrade);
  const validated: CalculatorPrefill = {};

  if (isCalculableBonus(search.bonus)) validated.bonus = search.bonus;

  if (isCharacterLevel(level)) validated.level = level;

  if (isUpgradeLevel(upgrade) && upgrade > 0) validated.upgrade = upgrade;

  if (isUnbindRarity(search.rarity)) validated.rarity = search.rarity;

  return validated;
};

export const validateCalculatorSearch = (
  search: Parameters<typeof validateCalculatorPrefill>[0] & {
    calculator?: unknown;
  },
): CalculatorSearch => {
  const calculator = readCalculatorId(String(search.calculator ?? ""));
  const prefill = validateCalculatorPrefill(search);

  return calculator ? { ...prefill, calculator } : prefill;
};
