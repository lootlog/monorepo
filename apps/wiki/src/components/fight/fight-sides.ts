import {
  BATTLE_SURFACE_COLORS,
  BATTLE_TEXT_COLORS,
} from "@lootlog/battle-ui/lib/battle-color-palette";

export const FIGHT_SIDES = [
  {
    text: BATTLE_TEXT_COLORS.team.friendly,
    fill: BATTLE_SURFACE_COLORS.team.friendlyFill,
    band: "fill-green-500/15",
    line: "stroke-green-500",
  },
  {
    text: BATTLE_TEXT_COLORS.team.enemy,
    fill: BATTLE_SURFACE_COLORS.team.enemyFill,
    band: "fill-red-500/15",
    line: "stroke-red-500",
  },
] as const;
