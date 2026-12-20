import { ArrowDown, ArrowUp, Copy, MoreHorizontal, Trash2 } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import { t } from "@/i18n/messages";
import type { TacticRuleHandlers } from "./tactic-rule-handlers";

type TacticRuleMenuProps = {
  position: number;
  handlers: TacticRuleHandlers;
};

export function TacticRuleMenu({ position, handlers }: TacticRuleMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={t("skills.tactics.ruleOptions", { position })}
          />
        }
      >
        <MoreHorizontal aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          disabled={handlers.duplicate === null}
          onClick={handlers.duplicate ?? undefined}
        >
          <Copy aria-hidden="true" />
          {t("skills.tactics.duplicate")}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={handlers.moveUp === null}
          onClick={handlers.moveUp ?? undefined}
        >
          <ArrowUp aria-hidden="true" />
          {t("skills.tactics.moveUp")}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={handlers.moveDown === null}
          onClick={handlers.moveDown ?? undefined}
        >
          <ArrowDown aria-hidden="true" />
          {t("skills.tactics.moveDown")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={handlers.remove}>
          <Trash2 aria-hidden="true" />
          {t("skills.tactics.remove")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
