import {
  ArrowDown,
  ArrowUp,
  Copy,
  GripVertical,
  MoreHorizontal,
  Trash2,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@lootlog/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import { formatDecimal } from "@lootlog/domain/locale";
import type {
  TacticCondition,
  TacticConditionAt,
  TacticConditionKind,
  TacticRule,
} from "@lootlog/domain/battle-tactics";
import { t } from "@/i18n/messages";
import type { TacticAction } from "./tactic-actions";
import { TacticActionMenu } from "./tactic-action-menu";
import { TacticAddConditionMenu } from "./tactic-add-condition-menu";
import { TacticConditionChip } from "./tactic-condition-chip";
import { useTacticDnd, type TacticDragItem } from "./tactic-dnd";
import { TacticDropZone } from "./tactic-drop-zone";
import { Hint } from "@/components/common/hint";

export const RULE_TONE = "bg-primary/15 text-primary ring-primary/30";

const takesCondition = (item: TacticDragItem) =>
  item.kind === "condition" || item.kind === "paletteCondition";

const takesConditionInto =
  (rule: number, isFull: boolean) => (item: TacticDragItem) =>
    takesCondition(item) &&
    (!isFull || (item.kind === "condition" && item.at.rule === rule));

export type TacticRuleHandlers = {
  readonly select: () => void;
  readonly setAction: (action: number) => void;
  readonly addCondition: (
    group: number | "new",
    kind: TacticConditionKind,
  ) => void;
  readonly setCondition: (
    at: TacticConditionAt,
    condition: TacticCondition,
  ) => void;
  readonly removeCondition: (at: TacticConditionAt) => void;
  readonly splitCondition: (at: TacticConditionAt) => void;
  readonly duplicate: (() => void) | null;
  readonly moveUp: (() => void) | null;
  readonly moveDown: (() => void) | null;
  readonly remove: () => void;
};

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
  const usageText = usage === null ? null : formatDecimal(usage);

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
          className="flex size-7 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground select-none [-webkit-touch-callout:none] hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:cursor-grabbing"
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
        {usageText === null ? null : (
          <Hint label={t("skills.tactics.usageHint")}>
            <span
              className={cn(
                "shrink-0 rounded-full px-2 py-0.5 text-xs whitespace-nowrap tabular-nums",
                usage === 0
                  ? "bg-destructive/15 text-destructive"
                  : "bg-background/60 text-muted-foreground",
              )}
            >
              {usage === 0 ? (
                <>
                  <span className="sm:hidden">
                    {t("skills.tactics.usageShort", { uses: usageText })}
                  </span>
                  <span className="max-sm:hidden">
                    {t("skills.tactics.unused")}
                  </span>
                </>
              ) : (
                <>
                  <span className="sm:hidden">
                    {t("skills.tactics.usageShort", { uses: usageText })}
                  </span>
                  <span className="max-sm:hidden">
                    {t("skills.tactics.usage", { uses: usageText })}
                  </span>
                </>
              )}
            </span>
          </Hint>
        )}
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
      </header>
      <div className="flex flex-col gap-1.5 p-2.5">
        {groups.map((conditions, group) => (
          <div key={group} className="flex flex-col gap-1.5">
            {group > 0 ? (
              <div className="flex items-center gap-2 text-[0.6875rem] font-black tracking-widest text-signal-timer uppercase">
                <span
                  aria-hidden="true"
                  className="h-px flex-1 bg-signal-timer/30"
                />
                {t("skills.tactics.or")}
                <span
                  aria-hidden="true"
                  className="h-px flex-1 bg-signal-timer/30"
                />
              </div>
            ) : null}
            <div className="flex items-start gap-2">
              <span className="mt-3 w-7 shrink-0 text-[0.6875rem] font-black tracking-widest text-muted-foreground uppercase max-sm:hidden">
                {t("skills.tactics.when")}
              </span>
              <TacticDropZone
                target={{
                  kind: "condition",
                  target: { rule: index, group, index: conditions.length },
                }}
                accepts={acceptsCondition}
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
                  const at = { rule: index, group, index: conditionIndex };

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
