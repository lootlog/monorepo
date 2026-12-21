import { useQuery } from "@tanstack/react-query";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import type { TacticRule } from "@lootlog/domain/battle-tactics";
import { loadSkillTree } from "@/lib/skills/skill-tree";

export const hasPreviousSkill = (rules: readonly TacticRule[]) =>
  rules.some((rule) =>
    rule.groups.some((group) =>
      group.some((condition) => condition.kind === "previous"),
    ),
  );

export const usePreviousSkills = (enabled: boolean) =>
  useQuery({
    queryKey: ["tactic-active-skills"],
    enabled,
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async () => {
      const trees = await Promise.all(PROFESSION_SHORTNAMES.map(loadSkillTree));

      return trees
        .flat()
        .filter((skill) => skill.active)
        .map(({ id, name }) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name, "pl"));
    },
  });
