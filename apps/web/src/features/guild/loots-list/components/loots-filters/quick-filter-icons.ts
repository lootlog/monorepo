import {
  Bookmark,
  BowArrow,
  Crown,
  Flame,
  Gem,
  Heart,
  Package,
  Shield,
  Skull,
  Star,
  Swords,
  Target,
  Trophy,
  Users,
  WandSparkles,
  Zap,
} from "lucide-react";

export const QUICK_FILTER_ICONS = {
  bookmark: Bookmark,
  star: Star,
  heart: Heart,
  gem: Gem,
  crown: Crown,
  flame: Flame,
  zap: Zap,
  skull: Skull,
  swords: Swords,
  shield: Shield,
  bow: BowArrow,
  wand: WandSparkles,
  package: Package,
  users: Users,
  target: Target,
  trophy: Trophy,
};

export type QuickFilterIcon = keyof typeof QUICK_FILTER_ICONS;

export const isQuickFilterIcon = (value: unknown): value is QuickFilterIcon =>
  typeof value === "string" &&
  Object.prototype.hasOwnProperty.call(QUICK_FILTER_ICONS, value);
