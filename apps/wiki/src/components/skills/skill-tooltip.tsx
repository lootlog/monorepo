import type { ReactNode } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { t } from "@/i18n/messages";
import type { SkillDefinition } from "@/lib/skills/skill-tree";

type SkillTooltipProps = {
  skill: SkillDefinition;
  children: ReactNode;
};

export function SkillTooltip({ skill, children }: SkillTooltipProps) {
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="flex shrink-0" />}>
        {children}
      </TooltipTrigger>
      <TooltipContent
        side="top"
        align="start"
        sideOffset={6}
        className="flex max-w-72 flex-col gap-1 py-2 text-left text-pretty"
      >
        <span className="text-sm font-semibold">{skill.name}</span>
        <span className="text-muted-foreground">
          {[
            skill.active ? t("skills.active") : t("skills.passive"),
            t("skills.requiresLevel", { level: skill.level }),
          ].join(" · ")}
        </span>
        <span>{skill.description}</span>
      </TooltipContent>
    </Tooltip>
  );
}
