import { Plus } from "lucide-react";
import type { ReactElement } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import type { TacticConditionKind } from "@lootlog/domain/battle-tactics";
import { t } from "@/i18n/messages";
import { TACTIC_CONDITION_CATEGORIES } from "./tactic-condition-categories";

export function TacticAddConditionMenu({
  trigger,
  label,
  onPick,
}: {
  trigger: ReactElement;
  label?: string;
  onPick: (kind: TacticConditionKind) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={trigger}>
        <Plus aria-hidden="true" />
        {label}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        {TACTIC_CONDITION_CATEGORIES.map(({ key, icon: Icon, kinds }) => (
          <DropdownMenuGroup key={key}>
            <DropdownMenuLabel>
              {t(`skills.tactics.categories.${key}`)}
            </DropdownMenuLabel>
            {kinds.map((kind) => (
              <DropdownMenuItem key={kind} onClick={() => onPick(kind)}>
                <Icon aria-hidden="true" />
                {t(`skills.tactics.blocks.${kind}`)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
