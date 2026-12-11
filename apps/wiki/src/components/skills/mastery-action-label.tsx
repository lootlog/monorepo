import type { LucideIcon } from "lucide-react";
import type { SkillDefinition } from "@/lib/skills/skill-tree";
import { MasteryActionIcon } from "./mastery-action-icon";

type MasteryActionLabelProps = {
  name: string;
  skill: SkillDefinition | undefined;
  icon?: LucideIcon;
  note?: string;
  isMuted: boolean;
};

export function MasteryActionLabel({
  name,
  skill,
  icon,
  note,
  isMuted,
}: MasteryActionLabelProps) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2.5">
      <MasteryActionIcon skill={skill} icon={icon} isMuted={isMuted} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[0.8125rem] leading-tight font-medium text-pretty text-foreground">
          {name}
        </span>
        {note ? <span className="text-xs text-destructive">{note}</span> : null}
      </span>
    </span>
  );
}
