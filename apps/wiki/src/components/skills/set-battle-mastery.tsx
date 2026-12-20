import { type LucideIcon, Plus, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@lootlog/ui/components/button";
import { Checkbox } from "@lootlog/ui/components/checkbox";
import { Label } from "@lootlog/ui/components/label";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { t } from "@/i18n/messages";
import {
  BATTLE_MASTERY_SLOTS,
  moveMasteryAction,
  queueMasteryAction,
  removeMasteryAction,
} from "@lootlog/domain/battle-mastery";
import {
  type SkillDefinition,
  skillState,
  type SkillWeapon,
} from "@/lib/skills/skill-tree";
import { OVERLINE_CLASS } from "@lootlog/ui/lib/overline";
import {
  ADDABLE_BASIC_ACTIONS,
  basicMasteryAction,
} from "./basic-mastery-actions";
import { MasteryActionLabel } from "./mastery-action-label";
import { MasterySlot } from "./mastery-slot";

type SetBattleMasteryProps = {
  title?: string;
  tree: readonly SkillDefinition[];
  weapons: ReadonlySet<SkillWeapon>;
};

type DescribedAction = {
  name: string;
  skill?: SkillDefinition;
  icon?: LucideIcon;
  note?: string;
};

export function SetBattleMastery({
  tree,
  weapons,
  title = t("skills.mastery.title"),
}: SetBattleMasteryProps) {
  const { set, changeMastery } = useEquipmentSet();
  const [dragged, setDragged] = useState<number | null>(null);
  const titleId = useId();
  const repeatId = useId();
  const availableId = useId();
  const queueId = useId();

  const { actions, repeat } = set.mastery;
  const isFull = actions.length >= BATTLE_MASTERY_SLOTS;

  const learnedActives = tree.filter(
    (skill) => skill.active && (set.skills[skill.id] ?? 0) > 0,
  );

  const available: {
    action: number;
    name: string;
    skill?: SkillDefinition;
    icon?: LucideIcon;
  }[] = [
    ...ADDABLE_BASIC_ACTIONS.map(({ action, name, icon }) => ({
      action,
      name: t(name),
      icon,
    })),
    ...learnedActives.map((skill) => ({
      action: skill.id,
      name: skill.name,
      skill,
    })),
  ];

  const describe = (action: number): DescribedAction => {
    const base = basicMasteryAction(action);

    if (base) return { name: t(base.name), icon: base.icon };

    const skill = tree.find((candidate) => candidate.id === action);

    if (!skill) return { name: t("skills.mastery.unknown") };

    const state = skillState(skill, set.skills, set.level, weapons);

    return {
      name: skill.name,
      skill,
      note:
        state.rank === 0
          ? t("skills.mastery.notLearned")
          : state.inactive
            ? t("skills.mastery.inactive")
            : undefined,
    };
  };

  const queue = (action: number) =>
    changeMastery((mastery) => queueMasteryAction(mastery, action));

  const move = (from: number, to: number) =>
    changeMastery((mastery) => moveMasteryAction(mastery, from, to));

  return (
    <SectionCard
      variant="band"
      aria-labelledby={titleId}
      className="@container"
    >
      <SectionCardHeader
        variant="band"
        id={titleId}
        title={title}
        description={t("skills.mastery.description")}
        actions={
          <>
            <span className="text-xs text-muted-foreground tabular-nums">
              {t("skills.mastery.slots", {
                used: actions.length,
                max: BATTLE_MASTERY_SLOTS,
              })}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={actions.length === 0}
              onClick={() =>
                changeMastery((mastery) => ({ ...mastery, actions: [] }))
              }
            >
              <Trash2 aria-hidden="true" />
              {t("skills.mastery.clear")}
            </Button>
          </>
        }
      />
      <div className="grid @3xl:grid-cols-[minmax(0,19rem)_minmax(0,1fr)]">
        <section
          aria-labelledby={availableId}
          className="flex flex-col gap-2 border-b border-border/70 px-3 py-4 sm:px-4 @3xl:border-r @3xl:border-b-0"
        >
          <div className="flex flex-col gap-0.5">
            <h3 id={availableId} className={OVERLINE_CLASS}>
              {t("skills.mastery.available")}
            </h3>
            <p className="text-xs text-pretty text-muted-foreground">
              {isFull
                ? t("skills.mastery.full")
                : t("skills.mastery.availableHint")}
            </p>
          </div>
          <ul className="flex flex-col gap-1">
            {available.map(({ action, name, skill, icon }) => (
              <li key={action}>
                <button
                  type="button"
                  disabled={isFull}
                  aria-label={t("skills.mastery.add", { action: name })}
                  onClick={() => queue(action)}
                  className="group flex w-full cursor-pointer items-center gap-2 rounded-lg border border-border/70 bg-background p-1 pr-2 text-left focus-ring transition-colors hover:border-primary/50 hover:bg-accent/40 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
                >
                  <MasteryActionLabel
                    name={name}
                    skill={skill}
                    icon={icon}
                    isMuted={false}
                  />
                  <Plus
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground group-hover:text-primary"
                  />
                </button>
              </li>
            ))}
          </ul>
          {learnedActives.length === 0 ? (
            <p className="text-xs text-pretty text-muted-foreground">
              {t("skills.mastery.noActives")}
            </p>
          ) : null}
        </section>
        <section
          aria-labelledby={queueId}
          className="flex min-w-0 flex-col gap-2 px-3 py-4 sm:px-4"
        >
          <div className="flex flex-col gap-0.5">
            <h3 id={queueId} className={OVERLINE_CLASS}>
              {t("skills.mastery.queueTitle")}
            </h3>
            <p className="text-xs text-pretty text-muted-foreground">
              {t("skills.mastery.queueHint")}
            </p>
          </div>
          {actions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-pretty text-muted-foreground">
              {t("skills.mastery.empty")}
            </p>
          ) : (
            <ol
              aria-label={t("skills.mastery.queue")}
              className="flex flex-col overflow-hidden rounded-lg border border-border/70"
            >
              {actions.map((action, index) => {
                const described = describe(action);

                return (
                  <MasterySlot
                    // oxlint-disable-next-line react-doctor/no-array-index-as-key -- an ordered queue repeats the same action, so only the position tells entries apart
                    key={`${index}-${action}`}
                    position={index + 1}
                    name={described.name}
                    skill={described.skill}
                    icon={described.icon}
                    note={described.note}
                    isDragged={dragged === index}
                    onDragStart={() => setDragged(index)}
                    onDrop={() => {
                      if (dragged !== null) move(dragged, index);

                      setDragged(null);
                    }}
                    onMoveUp={index === 0 ? null : () => move(index, index - 1)}
                    onMoveDown={
                      index === actions.length - 1
                        ? null
                        : () => move(index, index + 1)
                    }
                    onRemove={() =>
                      changeMastery((mastery) =>
                        removeMasteryAction(mastery, index),
                      )
                    }
                  />
                );
              })}
            </ol>
          )}
          <div className="flex flex-col gap-1 pt-1">
            <div className="flex items-center gap-2">
              <Checkbox
                id={repeatId}
                checked={repeat}
                onCheckedChange={(checked) =>
                  changeMastery((mastery) => ({
                    ...mastery,
                    repeat: checked === true,
                  }))
                }
              />
              <Label htmlFor={repeatId} className="cursor-pointer text-sm">
                {t("skills.mastery.repeat")}
              </Label>
            </div>
            <p className="text-xs text-muted-foreground">
              {repeat
                ? t("skills.mastery.repeatOn")
                : t("skills.mastery.repeatOff")}
            </p>
          </div>
        </section>
      </div>
    </SectionCard>
  );
}
