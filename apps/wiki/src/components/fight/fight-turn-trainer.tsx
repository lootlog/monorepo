import { useEffect, useRef, useState } from "react";
import { Button } from "@lootlog/ui/components/button";
import { DecisionComparisons } from "@/components/common/decision-comparisons";
import { masteryActionName } from "@/components/skills/basic-mastery-actions";
import { TacticSelect } from "@/components/tactics/tactic-select";
import { t } from "@/i18n/messages";
import type { DecisionComparison } from "@/lib/fight/fight-comparison";
import { startFightScorer } from "@/lib/fight/fight-scorer";
import { actionOf } from "@/lib/fight/fight-skills";
import type { TrainingDecision } from "@/lib/fight/fight-training";

type Props = { decision: TrainingDecision };

export function FightTurnTrainer({ decision }: Props) {
  const { actor, choices, selected } = decision;

  const nameOf = (action: number) =>
    masteryActionName(
      action,
      (id) =>
        actor.combatant.tactics.actives.find((skill) => skill.id === id)?.name,
    );

  const options = choices.map((step) => ({
    value: String(actionOf(step)),
    label: nameOf(actionOf(step)),
  }));

  const [choice, choose] = useState(options[0]?.value ?? "");

  const [result, setResult] = useState<
    "running" | "failed" | DecisionComparison | null
  >(null);

  const running = useRef<AbortController | null>(null);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- terminates the worker when the replay leaves this turn
  useEffect(() => () => running.current?.abort(), []);

  const reset = () => {
    running.current?.abort();
    setResult(null);
  };

  const compare = async () => {
    reset();
    const controller = new AbortController();
    running.current = controller;
    setResult("running");

    const scorer = startFightScorer(controller.signal, () => {}, undefined, 1);

    const comparison = await scorer
      .compareTurn(decision, Number(choice))
      .catch(() => null)
      .finally(scorer.close);

    if (!controller.signal.aborted) setResult(comparison ?? "failed");
  };

  return (
    <section className="flex min-w-0 flex-col gap-2 text-sm md:col-span-2">
      <h3 className="font-medium">{t("fightPage.training.title")}</h3>
      <p className="text-xs text-muted-foreground">
        {t("fightPage.training.perspective", {
          actor: actor.combatant.name,
          move: nameOf(actionOf(selected)),
        })}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <TacticSelect
          value={choice}
          options={options}
          label={t("fightPage.training.choice")}
          onChange={(value) => {
            reset();
            choose(value);
          }}
        />
        {result === "running" ? (
          <Button type="button" size="sm" variant="outline" onClick={reset}>
            {t("fightPage.training.cancel")}
          </Button>
        ) : (
          <Button type="button" size="sm" onClick={() => void compare()}>
            {t("fightPage.training.compare")}
          </Button>
        )}
      </div>
      <div aria-live="polite">
        {result === "running" ? (
          <p>{t("fightPage.training.running")}</p>
        ) : result === "failed" ? (
          <p>{t("fightPage.training.failed")}</p>
        ) : result ? (
          <DecisionComparisons comparisons={[result]} actionName={nameOf} />
        ) : null}
      </div>
    </section>
  );
}
