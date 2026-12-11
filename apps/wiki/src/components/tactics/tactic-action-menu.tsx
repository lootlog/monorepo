import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import { MasteryActionIcon } from "@/components/skills/mastery-action-icon";
import type { TacticAction } from "./tactic-actions";

export function TacticActionMenu({
  action,
  actions,
  label,
  onChange,
}: {
  action: TacticAction;
  actions: readonly TacticAction[];
  label: string;
  onChange: (action: number) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label={label}
            className="inline-flex max-w-full min-w-0 items-center gap-2 rounded-md py-0.5 pr-2 pl-0.5 text-sm font-semibold hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          />
        }
      >
        <MasteryActionIcon
          skill={action.skill}
          icon={action.icon}
          isMuted={false}
        />
        <span className="truncate">{action.name}</span>
        <ChevronDown
          aria-hidden="true"
          className="size-3.5 shrink-0 opacity-60"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80">
        {actions.map((candidate) => (
          <DropdownMenuItem
            key={candidate.action}
            onClick={() => onChange(candidate.action)}
          >
            <MasteryActionIcon
              skill={candidate.skill}
              icon={candidate.icon}
              isMuted={false}
            />
            {candidate.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
