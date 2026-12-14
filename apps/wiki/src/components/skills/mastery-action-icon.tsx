import { type LucideIcon, Sword } from "lucide-react";
import { cn } from "cn";
import type { SkillDefinition } from "@/lib/skills/skill-tree";
import { SkillIcon } from "./skill-icon";
import { SkillTooltip } from "./skill-tooltip";

type MasteryActionIconProps = {
  skill: SkillDefinition | undefined;
  icon?: LucideIcon;
  isMuted: boolean;
};

export function MasteryActionIcon({
  skill,
  icon: Icon = Sword,
  isMuted,
}: MasteryActionIconProps) {
  if (skill) {
    return (
      <SkillTooltip skill={skill}>
        <SkillIcon skill={skill} isMuted={isMuted} />
      </SkillTooltip>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground ring-1 ring-border/60",
        isMuted && "opacity-60",
      )}
    >
      <Icon className="size-4" />
    </span>
  );
}
