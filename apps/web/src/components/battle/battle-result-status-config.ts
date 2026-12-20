import { BATTLE_BADGE_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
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
    className: string;
    icon: LucideIcon;
    labelKey: string;
  }
> = {
  won: {
    className: BATTLE_BADGE_COLORS.result.won,
    icon: Trophy,
    labelKey: "battlePanel.list.results.won",
  },
  lost: {
    className: BATTLE_BADGE_COLORS.result.lost,
    icon: XCircle,
    labelKey: "battlePanel.list.results.lost",
  },
  draw: {
    className: BATTLE_BADGE_COLORS.result.draw,
    icon: Equal,
    labelKey: "battlePanel.list.results.draw",
  },
  flee: {
    className: BATTLE_BADGE_COLORS.result.flee,
    icon: Flag,
    labelKey: "battlePanel.list.results.flee",
  },
  unfinished: {
    className: BATTLE_BADGE_COLORS.result.unfinished,
    icon: CircleDashed,
    labelKey: "battlePanel.list.results.unfinished",
  },
};
