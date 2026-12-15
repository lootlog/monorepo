import {
  DEFAULT_NPC_TYPE_COLORS,
  type AppearanceNpcType,
} from "@lootlog/schema/npc-appearance";
import type { CSSProperties } from "react";

type NpcTypeColorStyle = CSSProperties & { "--npc-type": string };

export const npcTypeColorStyle = (
  type: AppearanceNpcType,
): NpcTypeColorStyle => ({ "--npc-type": DEFAULT_NPC_TYPE_COLORS[type] });

export const NPC_TYPE_TEXT_CLASS =
  "text-[color-mix(in_oklab,var(--npc-type)_60%,var(--foreground))]";

export const NPC_TYPE_SURFACE_CLASS = "bg-(--npc-type)/10";

export const NPC_TYPE_BADGE_CLASS = `${NPC_TYPE_SURFACE_CLASS} ${NPC_TYPE_TEXT_CLASS} border-(--npc-type)/20`;

export const NPC_TYPE_PILL_CLASS = `${NPC_TYPE_TEXT_CLASS} aria-pressed:border-(--npc-type)/80 aria-pressed:bg-(--npc-type)/15 aria-pressed:shadow-[0_0_12px_color-mix(in_oklab,var(--npc-type)_28%,transparent)]`;
