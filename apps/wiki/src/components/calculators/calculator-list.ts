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
  icon: LucideIcon;
};

export const CALCULATOR_GROUPS = [
  {
    titleKey: "calculators.groups.combat",
    calculators: [
      {
        id: "defence",
        titleKey: "calculators.defence.title",
        icon: Shield,
      },
      {
        id: "attack-speed",
        titleKey: "calculators.attackSpeed.title",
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
        icon: Sparkles,
      },
      {
        id: "anguish",
        titleKey: "calculators.anguish.title",
        icon: Droplet,
      },
      {
        id: "holy-touch",
        titleKey: "calculators.holyTouch.title",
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
        icon: ArrowRightLeft,
      },
      { id: "unbind", titleKey: "calculators.unbind.title", icon: Unlink },
      {
        id: "profession-change",
        titleKey: "calculators.profession.title",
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

const CALCULATORS = CALCULATOR_GROUPS.flatMap(
  ({ calculators }): readonly Calculator[] => calculators,
);

const CALCULATOR_IDS: readonly string[] = CALCULATORS.map(({ id }) => id);

export const calculatorTitleKey = (id: CalculatorId) =>
  CALCULATORS.find((calculator) => calculator.id === id)?.titleKey ??
  "calculators.title";

export const DEFAULT_CALCULATOR: CalculatorId = "defence";

export const isCalculatorId = (value: string): value is CalculatorId =>
  CALCULATOR_IDS.includes(value);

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
  isCalculatorId(value) ? value : LEGACY_CALCULATOR_IDS.get(value);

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
