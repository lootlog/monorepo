import {
  Biohazard,
  Droplets,
  Flame,
  ShieldOff,
  Snowflake,
  Zap,
} from "lucide-react";
import { parseItemStatEntries } from "@lootlog/domain/item-stat";

const DAMAGE_TYPES = [
  { key: "fire", icon: Flame, className: "text-orange-400" },
  { key: "light", icon: Zap, className: "text-yellow-300" },
  { key: "frost", icon: Snowflake, className: "text-sky-300" },
  { key: "poison", icon: Biohazard, className: "text-lime-400" },
  { key: "wound", icon: Droplets, className: "text-red-400" },
  { key: "pierce", icon: ShieldOff, className: "text-zinc-300" },
] as const;

export const findDamageTypes = (stat: string) => {
  const keys = new Set(parseItemStatEntries(stat).map(({ key }) => key));

  return DAMAGE_TYPES.filter(({ key }) => keys.has(key));
};

export type DamageTypeKey = (typeof DAMAGE_TYPES)[number]["key"];

export const damageTypeStyle = (key: DamageTypeKey) =>
  DAMAGE_TYPES.find((type) => type.key === key);

const BONUS_ELEMENTS = new Map<string, DamageTypeKey>([
  ["dmgmulfire", "fire"],
  ["resfire", "fire"],
  ["dmgmulfrost", "frost"],
  ["resfrost", "frost"],
  ["dmgmullight", "light"],
  ["reslight", "light"],
  ["dmgmulpoison", "poison"],
  ["act", "poison"],
  ["dmgmulwound", "wound"],
]);

export const bonusElementStyle = (key: string) => {
  const element = BONUS_ELEMENTS.get(key);

  return element ? damageTypeStyle(element) : undefined;
};
