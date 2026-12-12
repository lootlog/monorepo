import { GripVertical, Trash2 } from "lucide-react";
import { useState } from "react";
import { cn } from "cn";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import type { TacticConditionKind } from "@lootlog/domain/battle-tactics";
import { MasteryActionIcon } from "@/components/skills/mastery-action-icon";
import { t } from "@/i18n/messages";
import type { TacticAction } from "./tactic-actions";
import { TACTIC_BLOCK_CLASS } from "./tactic-condition-chip";
import { TACTIC_CONDITION_CATEGORIES } from "./tactic-condition-categories";
import { useTacticDnd } from "./tactic-dnd";
import { TacticDropZone } from "./tactic-drop-zone";
import { RULE_TONE } from "./tactic-rule-block";
import type { ResolvedTacticTemplate } from "@/lib/fight/tactic-templates";

const PALETTE_TABS = ["actions", "conditions", "templates"] as const;

type PaletteTab = (typeof PALETTE_TABS)[number];

const TAB_LABELS = {
  actions: "skills.tactics.paletteActions",
  conditions: "skills.tactics.paletteConditions",
  templates: "skills.tactics.paletteTemplates",
} as const satisfies Record<PaletteTab, string>;

const TEMPLATE_TONE = "bg-card text-foreground ring-border";

export function TacticPalette({
  actions,
  templates,
  selectedPosition,
  canAddRule,
  canAddCondition,
  onAction,
  onCondition,
  onTemplate,
}: {
  actions: readonly TacticAction[];
  templates: readonly ResolvedTacticTemplate[];
  selectedPosition: number | null;
  canAddRule: boolean;
  canAddCondition: boolean;
  onAction: (action: number) => void;
  onCondition: (kind: TacticConditionKind) => void;
  onTemplate: (template: ResolvedTacticTemplate) => void;
}) {
  const { drag, begin } = useTacticDnd();
  const [tab, setTab] = useState<PaletteTab>("conditions");

  const isRemoving =
    drag !== null &&
    (drag.item.kind === "condition" || drag.item.kind === "rule");

  const hint = {
    actions: t("skills.tactics.actionsHint"),
    conditions:
      selectedPosition === null
        ? t("skills.tactics.conditionsHintNoRule")
        : t("skills.tactics.conditionsHint", { position: selectedPosition }),
    templates: t("skills.tactics.templatesHint"),
  }[tab];

  return (
    <TacticDropZone
      target={{ kind: "trash" }}
      accepts={(item) => item.kind === "condition" || item.kind === "rule"}
      className="relative flex flex-col gap-3 p-3 max-md:max-h-[40dvh] max-md:overflow-y-auto md:sticky md:top-(--set-sticky-top,4.5rem) md:max-h-[calc(100dvh-var(--set-sticky-top,4.5rem)-1rem)] md:overflow-y-auto md:[scrollbar-width:thin]"
    >
      {isRemoving ? (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-destructive/60 bg-destructive/10 text-sm font-semibold text-destructive backdrop-blur-[1px]">
          <Trash2 aria-hidden="true" className="size-6" />
          {t("skills.tactics.dropToRemove")}
        </div>
      ) : null}
      <ToggleGroup
        aria-label={t("skills.tactics.palette")}
        variant="outline"
        size="sm"
        value={[tab]}
        onValueChange={([next]) =>
          setTab(PALETTE_TABS.find((candidate) => candidate === next) ?? tab)
        }
        className="w-full"
      >
        {PALETTE_TABS.map((option) => (
          <ToggleGroupItem key={option} value={option} className="flex-1">
            {t(TAB_LABELS[option])}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p className="text-xs text-pretty text-muted-foreground">{hint}</p>
      {tab === "actions" ? (
        <div className="flex flex-col gap-1.5">
          {actions.map((action) => (
            <button
              key={action.action}
              type="button"
              disabled={!canAddRule}
              onPointerDown={(event) => {
                if (canAddRule) {
                  begin(
                    event,
                    { kind: "paletteAction", action: action.action },
                    { label: action.name, tone: RULE_TONE },
                  );
                }
              }}
              onClick={() => onAction(action.action)}
              className={cn(
                TACTIC_BLOCK_CLASS,
                "h-auto p-1 pr-2 text-left text-sm font-medium disabled:pointer-events-none disabled:opacity-50",
                RULE_TONE,
              )}
            >
              <MasteryActionIcon
                skill={action.skill}
                icon={action.icon}
                isMuted={false}
              />
              <span className="flex-1 truncate text-foreground">
                {action.name}
              </span>
              <GripVertical
                aria-hidden="true"
                className="size-3.5 opacity-50"
              />
            </button>
          ))}
        </div>
      ) : null}
      {tab === "conditions"
        ? TACTIC_CONDITION_CATEGORIES.map(
            ({ key, icon: Icon, tone, kinds }) => (
              <section key={key} className="flex flex-col gap-1.5">
                <h3 className="text-[0.6875rem] font-bold tracking-wider text-muted-foreground uppercase">
                  {t(`skills.tactics.categories.${key}`)}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {kinds.map((kind) => {
                    const label = t(`skills.tactics.blocks.${kind}`);

                    return (
                      <button
                        key={kind}
                        type="button"
                        disabled={!canAddCondition}
                        onPointerDown={(event) => {
                          if (canAddCondition) {
                            begin(
                              event,
                              { kind: "paletteCondition", condition: kind },
                              { label, tone },
                            );
                          }
                        }}
                        onClick={() => onCondition(kind)}
                        className={cn(
                          TACTIC_BLOCK_CLASS,
                          "disabled:cursor-default disabled:opacity-50",
                          tone,
                        )}
                      >
                        <Icon aria-hidden="true" className="size-3.5" />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </section>
            ),
          )
        : null}
      {tab === "templates" ? (
        templates.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("skills.tactics.noTemplates")}
          </p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {templates.map((template) => {
              const name = t(`skills.tactics.templates.${template.key}.name`);

              return (
                <button
                  key={template.key}
                  type="button"
                  disabled={!canAddRule}
                  onPointerDown={(event) => {
                    if (canAddRule) {
                      begin(
                        event,
                        { kind: "paletteTemplate", key: template.key },
                        { label: name, tone: TEMPLATE_TONE },
                      );
                    }
                  }}
                  onClick={() => onTemplate(template)}
                  className="flex cursor-grab flex-col gap-0.5 rounded-lg border border-dashed border-border bg-muted/30 p-2 text-left select-none [-webkit-touch-callout:none] hover:-translate-y-px hover:border-primary/60 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:cursor-grabbing disabled:pointer-events-none disabled:opacity-50 motion-safe:transition"
                >
                  <span className="text-sm font-medium">{name}</span>
                  <span className="text-xs text-pretty text-muted-foreground">
                    {t(`skills.tactics.templates.${template.key}.hint`)}
                  </span>
                </button>
              );
            })}
          </div>
        )
      ) : null}
    </TacticDropZone>
  );
}
