import type { SkillRanks } from "@lootlog/domain/equipment-set";
import type { SkillDefinition } from "@/lib/skills/skill-tree";

export const SKILL_FILTERS = ["all", "active", "passive", "learned"] as const;

export type SkillFilter = (typeof SKILL_FILTERS)[number];

export const isSkillFilter = (value: unknown): value is SkillFilter =>
  SKILL_FILTERS.some((filter) => filter === value);

export const matchesSkillFilter = (
  filter: SkillFilter,
  skill: SkillDefinition,
  ranks: SkillRanks,
) => {
  switch (filter) {
    case "all":
      return true;
    case "active":
      return skill.active;
    case "passive":
      return !skill.active;
    case "learned":
      return (ranks[skill.id] ?? 0) > 0;
  }
};
