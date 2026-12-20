import { Button } from "@lootlog/ui/components/button";
import type { TacticCondition } from "@lootlog/domain/battle-tactics";
import { t } from "@/i18n/messages";
import { TacticAddConditionMenu } from "./tactic-add-condition-menu";
import { TacticConditionChip } from "./tactic-condition-chip";
import type { TacticDragItem } from "./tactic-dnd";
import { TacticDropZone } from "./tactic-drop-zone";
import type { TacticRuleHandlers } from "./tactic-rule-handlers";

type TacticRuleGroupProps = {
  rule: number;
  group: number;
  conditions: readonly TacticCondition[];
  isFull: boolean;
  accepts: (item: TacticDragItem) => boolean;
  handlers: TacticRuleHandlers;
};

export function TacticRuleGroup({
  rule,
  group,
  conditions,
  isFull,
  accepts,
  handlers,
}: TacticRuleGroupProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {group > 0 ? (
        <div className="flex items-center gap-2 text-[0.6875rem] font-black tracking-widest text-signal-timer uppercase">
          <span aria-hidden="true" className="h-px flex-1 bg-signal-timer/30" />
          {t("skills.tactics.or")}
          <span aria-hidden="true" className="h-px flex-1 bg-signal-timer/30" />
        </div>
      ) : null}
      <div className="flex items-start gap-2">
        <span className="mt-3 w-7 shrink-0 text-[0.6875rem] font-black tracking-widest text-muted-foreground uppercase max-sm:hidden">
          {t("skills.tactics.when")}
        </span>
        <TacticDropZone
          target={{
            kind: "condition",
            target: { rule, group, index: conditions.length },
          }}
          accepts={accepts}
          className="flex min-h-11 flex-1 flex-wrap items-center gap-1.5 rounded-lg border border-dashed border-border/70 bg-background/40 p-1.5 motion-safe:transition"
          readyClassName="border-primary/40"
          hoverClassName="border-primary bg-primary/10"
        >
          {conditions.length === 0 ? (
            <span className="px-1.5 text-xs text-muted-foreground">
              {t("skills.tactics.dropCondition")}
            </span>
          ) : null}
          {conditions.map((condition, conditionIndex) => {
            const at = { rule, group, index: conditionIndex };

            return (
              <span
                key={`${conditionIndex}-${condition.kind}`}
                className="flex items-center gap-1.5"
              >
                {conditionIndex > 0 ? (
                  <span className="text-[0.6875rem] font-bold text-muted-foreground">
                    {t("skills.tactics.and")}
                  </span>
                ) : null}
                <TacticConditionChip
                  at={at}
                  condition={condition}
                  onChange={(next) => handlers.setCondition(at, next)}
                  onRemove={() => handlers.removeCondition(at)}
                  onSplit={
                    conditions.length > 1
                      ? () => handlers.splitCondition(at)
                      : null
                  }
                />
              </span>
            );
          })}
          {isFull ? null : (
            <TacticAddConditionMenu
              trigger={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t("skills.tactics.addCondition")}
                  className="text-muted-foreground"
                />
              }
              onPick={(kind) => handlers.addCondition(group, kind)}
            />
          )}
        </TacticDropZone>
      </div>
    </div>
  );
}
