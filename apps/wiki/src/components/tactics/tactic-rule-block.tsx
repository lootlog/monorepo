import { GripVertical } from "lucide-react";
import { cn } from "cn";
import { Button } from "@lootlog/ui/components/button";
import type { TacticRule } from "@lootlog/domain/battle-tactics";
import { t } from "@/i18n/messages";
import type { TacticAction } from "./tactic-actions";
import { TacticActionMenu } from "./tactic-action-menu";
import { TacticAddConditionMenu } from "./tactic-add-condition-menu";
import { useTacticDnd, type TacticDragItem } from "./tactic-dnd";
import { TacticDropZone } from "./tactic-drop-zone";
import { TacticRuleGroup } from "./tactic-rule-group";
import type { TacticRuleHandlers } from "./tactic-rule-handlers";
import { TacticRuleMenu } from "./tactic-rule-menu";
import { TacticRuleUsage } from "./tactic-rule-usage";

export const RULE_TONE = "bg-primary/15 text-primary ring-primary/30";

const takesCondition = (item: TacticDragItem) =>
  item.kind === "condition" || item.kind === "paletteCondition";

const takesConditionInto =
  (rule: number, isFull: boolean) => (item: TacticDragItem) =>
    takesCondition(item) &&
    (!isFull || (item.kind === "condition" && item.at.rule === rule));

export function TacticRuleBlock({
  rule,
  index,
  action,
  actions,
  usage,
  isSelected,
  isFull,
  handlers,
}: {
  rule: TacticRule;
  index: number;
  action: TacticAction;
  actions: readonly TacticAction[];
  usage: number | null;
  isSelected: boolean;
  isFull: boolean;
  handlers: TacticRuleHandlers;
}) {
  const { drag, begin } = useTacticDnd();
  const position = index + 1;
  const groups = rule.groups.length > 0 ? rule.groups : [[]];
  const isDragged = drag?.item.kind === "rule" && drag.item.index === index;
  const acceptsCondition = takesConditionInto(index, isFull);
  const isTakingCondition = drag !== null && acceptsCondition(drag.item);

  return (
    <article
      aria-label={t("skills.tactics.rule", { position, action: action.name })}
      onPointerDownCapture={handlers.select}
      onFocusCapture={handlers.select}
      className={cn(
        "rounded-xl border border-border bg-card shadow-sm motion-safe:transition",
        isSelected && "border-primary/50 shadow-md",
        isDragged && "opacity-30",
      )}
    >
      <header className="flex items-center gap-2 rounded-t-xl border-b border-border/60 bg-primary/8 px-2 py-1.5">
        <button
          type="button"
          aria-label={t("skills.tactics.dragRule", { position })}
          onPointerDown={(event) =>
            begin(
              event,
              { kind: "rule", index },
              { label: `${position}. ${action.name}`, tone: RULE_TONE },
            )
          }
          className="flex size-7 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground select-none [-webkit-touch-callout:none] hover:bg-muted hover:text-foreground focus-ring active:cursor-grabbing"
        >
          <GripVertical aria-hidden="true" className="size-4" />
        </button>
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/20 text-xs font-bold text-primary tabular-nums">
          {position}
        </span>
        <span className="text-[0.6875rem] font-black tracking-widest whitespace-nowrap text-primary uppercase max-sm:sr-only">
          {t("skills.tactics.use")}
        </span>
        <TacticDropZone
          target={{ kind: "action", rule: index }}
          accepts={(item) => item.kind === "paletteAction"}
          className="min-w-0 flex-1 rounded-lg motion-safe:transition"
          readyClassName="ring-1 ring-primary/40"
          hoverClassName="bg-primary/15 ring-2 ring-primary"
        >
          <TacticActionMenu
            action={action}
            actions={actions}
            label={t("skills.tactics.action", { position })}
            onChange={handlers.setAction}
          />
        </TacticDropZone>
        <TacticRuleUsage usage={usage} />
        <TacticRuleMenu position={position} handlers={handlers} />
      </header>
      <div className="flex flex-col gap-1.5 p-2.5">
        {groups.map((conditions, group) => (
          <TacticRuleGroup
            key={group}
            rule={index}
            group={group}
            conditions={conditions}
            isFull={isFull}
            accepts={acceptsCondition}
            handlers={handlers}
          />
        ))}
        {rule.groups.length > 0 && (!isFull || isTakingCondition) ? (
          <TacticDropZone
            target={{
              kind: "condition",
              target: { rule: index, group: "new" },
            }}
            accepts={acceptsCondition}
            className="flex sm:ml-9"
            readyClassName="min-h-10 items-center justify-center rounded-lg border border-dashed border-signal-timer/50 bg-signal-timer/5 text-xs text-signal-timer"
            hoverClassName="bg-signal-timer/15"
          >
            {isTakingCondition ? (
              t("skills.tactics.dropAlternative")
            ) : (
              <TacticAddConditionMenu
                label={t("skills.tactics.addOr")}
                trigger={
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="text-signal-timer/80 hover:text-signal-timer"
                  />
                }
                onPick={(kind) => handlers.addCondition("new", kind)}
              />
            )}
          </TacticDropZone>
        ) : null}
      </div>
    </article>
  );
}
