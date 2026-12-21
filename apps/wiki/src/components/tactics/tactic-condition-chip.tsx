import { ArrowRightLeft, Trash2 } from "lucide-react";
import { cn } from "cn";
import { Button } from "@lootlog/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@lootlog/ui/components/popover";
import type {
  TacticCondition,
  TacticConditionAt,
} from "@lootlog/domain/battle-tactics";
import { t } from "@/i18n/messages";
import { usePreviousSkills } from "./use-previous-skills";
import { conditionLook } from "./tactic-condition-categories";
import { TacticConditionField } from "./tactic-condition-field";
import { tacticConditionText } from "./tactic-condition-text";
import { DROP_ATTRIBUTE, sameDropTarget, useTacticDnd } from "./tactic-dnd";

export const TACTIC_BLOCK_CLASS =
  "inline-flex h-8 cursor-grab items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold ring-1 select-none [-webkit-touch-callout:none] hover:-translate-y-px hover:shadow-md focus-ring active:cursor-grabbing motion-safe:transition";

export function TacticConditionChip({
  at,
  condition,
  onChange,
  onRemove,
  onSplit,
}: {
  at: TacticConditionAt;
  condition: TacticCondition;
  onChange: (condition: TacticCondition) => void;
  onRemove: () => void;
  onSplit: (() => void) | null;
}) {
  const { drag, begin } = useTacticDnd();
  const { icon: Icon, tone } = conditionLook(condition.kind);
  const { data: skills } = usePreviousSkills(condition.kind === "previous");
  const label = tacticConditionText(condition, skills);
  const target = { kind: "condition", target: at } as const;

  const isDragged =
    drag?.item.kind === "condition" &&
    JSON.stringify(drag.item.at) === JSON.stringify(at);

  const isInsertPoint =
    drag !== null &&
    (drag.item.kind === "condition" || drag.item.kind === "paletteCondition") &&
    sameDropTarget(drag.target, target);

  return (
    <span
      {...{ [DROP_ATTRIBUTE]: JSON.stringify(target) }}
      className="relative flex min-w-0 max-w-full items-center"
    >
      {isInsertPoint ? (
        <span
          aria-hidden="true"
          className="absolute -left-1.5 h-7 w-1 rounded-full bg-primary"
        />
      ) : null}
      <Popover>
        <PopoverTrigger
          render={
            <button
              type="button"
              onPointerDown={(event) =>
                begin(event, { kind: "condition", at }, { label, tone })
              }
              className={cn(
                TACTIC_BLOCK_CLASS,
                "h-auto min-h-8 max-w-full py-1 text-left shadow-sm",
                tone,
                isDragged && "opacity-30",
              )}
            />
          }
        >
          <Icon aria-hidden="true" className="size-3.5" />
          {label}
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="flex w-auto flex-col gap-3 p-3"
        >
          <TacticConditionField condition={condition} onChange={onChange} />
          <div className="flex gap-1.5 border-t border-border/60 pt-2">
            {onSplit ? (
              <Button type="button" size="xs" variant="ghost" onClick={onSplit}>
                <ArrowRightLeft aria-hidden="true" />
                {t("skills.tactics.splitCondition")}
              </Button>
            ) : null}
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className="ml-auto text-destructive"
              aria-label={t("skills.tactics.removeCondition", {
                condition: label,
              })}
              onClick={onRemove}
            >
              <Trash2 aria-hidden="true" />
              {t("skills.tactics.removeShort")}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </span>
  );
}
