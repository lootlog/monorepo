import type { BadgeProps } from "@lootlog/ui/components/badge";
import {
  CircleDashed,
  Equal,
  Flag,
  Trophy,
  XCircle,
  type LucideIcon,
} from "lucide-react";

export type BattleResultStatusValue =
  | "draw"
  | "flee"
  | "lost"
  | "unfinished"
  | "won";

export const BATTLE_RESULT_STATUS_CONFIG: Record<
  BattleResultStatusValue,
  {
    variant: BadgeProps["variant"];
    icon: LucideIcon;
    labelKey: string;
  }
> = {
  won: {
    variant: "ready",
    icon: Trophy,
    labelKey: "battlePanel.list.results.won",
  },
  lost: {
    variant: "alert",
    icon: XCircle,
    labelKey: "battlePanel.list.results.lost",
  },
  draw: {
    variant: "live",
    icon: Equal,
    labelKey: "battlePanel.list.results.draw",
  },
  flee: {
    variant: "timer",
    icon: Flag,
    labelKey: "battlePanel.list.results.flee",
  },
  unfinished: {
    variant: "secondary",
    icon: CircleDashed,
    labelKey: "battlePanel.list.results.unfinished",
  },
};
