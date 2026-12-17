import { BATTLE_BADGE_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import {
  Biohazard,
  Flame,
  HeartCrack,
  Snowflake,
  Sword,
  Zap,
  type LucideIcon,
} from "lucide-react";

type BattleDamageTagKey =
  | "fire"
  | "frost"
  | "lightning"
  | "physical"
  | "poison"
  | "wound";

export type BattleDamageTagWarrior = {
  fireDamage?: number | null;
  frostDamage?: number | null;
  lightningDamage?: number | null;
  poisonDamageTaken?: number | null;
  prof?: string;
  woundDamageTaken?: number | null;
};

type BattleDamageTag = {
  badgeClassName: string;
  icon: LucideIcon;
  isSecondary: boolean;
  key: BattleDamageTagKey;
};

const DAMAGE_TAG_CONFIG: Record<
  BattleDamageTagKey,
  Pick<BattleDamageTag, "badgeClassName" | "icon">
> = {
  fire: {
    badgeClassName: BATTLE_BADGE_COLORS.damage.fire,
    icon: Flame,
  },
  frost: {
    badgeClassName: BATTLE_BADGE_COLORS.damage.frost,
    icon: Snowflake,
  },
  lightning: {
    badgeClassName: BATTLE_BADGE_COLORS.damage.lightning,
    icon: Zap,
  },
  physical: {
    badgeClassName: BATTLE_BADGE_COLORS.damage.physical,
    icon: Sword,
  },
  poison: {
    badgeClassName: BATTLE_BADGE_COLORS.damage.poison,
    icon: Biohazard,
  },
  wound: {
    badgeClassName: BATTLE_BADGE_COLORS.damage.wound,
    icon: HeartCrack,
  },
};

const SECONDARY_ELEMENT_SHARE = 0.25;

const PHYSICAL_PROFESSIONS = new Set(["w", "h", "b"]);

const toDamage = (value: number | null | undefined) =>
  value !== null && value !== undefined && Number.isFinite(value) ? value : 0;

const sumDamage = (
  warriors: BattleDamageTagWarrior[],
  getValue: (warrior: BattleDamageTagWarrior) => number | null | undefined,
) => warriors.reduce((sum, warrior) => sum + toDamage(getValue(warrior)), 0);

const byDamageDescending = (
  amounts: { key: BattleDamageTagKey; damage: number }[],
) =>
  amounts
    .filter(({ damage }) => damage > 0)
    .sort((left, right) => right.damage - left.damage);

export const getBattleDamageTags = (
  warrior: BattleDamageTagWarrior,
  opposingTeam: BattleDamageTagWarrior[],
): BattleDamageTag[] => {
  const elements = byDamageDescending([
    { key: "fire", damage: toDamage(warrior.fireDamage) },
    { key: "frost", damage: toDamage(warrior.frostDamage) },
    { key: "lightning", damage: toDamage(warrior.lightningDamage) },
  ]);

  const mainElementDamage = elements[0]?.damage ?? 0;

  const afflictions = byDamageDescending([
    {
      key: "poison",
      damage: sumDamage(opposingTeam, (opponent) => opponent.poisonDamageTaken),
    },
    {
      key: "wound",
      damage: sumDamage(opposingTeam, (opponent) => opponent.woundDamageTaken),
    },
  ]);

  const isPhysical =
    opposingTeam.length > 0 &&
    afflictions.length === 0 &&
    PHYSICAL_PROFESSIONS.has(warrior.prof ?? "");

  return [
    ...(isPhysical
      ? [
          {
            key: "physical" as const,
            ...DAMAGE_TAG_CONFIG.physical,
            isSecondary: false,
          },
        ]
      : []),
    ...elements.map(({ key, damage }) => ({
      key,
      ...DAMAGE_TAG_CONFIG[key],
      isSecondary: damage < mainElementDamage * SECONDARY_ELEMENT_SHARE,
    })),
    ...afflictions.map(({ key }) => ({
      key,
      ...DAMAGE_TAG_CONFIG[key],
      isSecondary: false,
    })),
  ];
};
