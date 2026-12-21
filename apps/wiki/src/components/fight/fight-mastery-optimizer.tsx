import { useQueryClient } from "@tanstack/react-query";
import { practiceRivals } from "@/lib/fight/practice-rivals";
import { withBattleAi } from "@lootlog/domain/battle-tactics";
import { useEffect, useId, useRef, useState } from "react";
import { Progress } from "@lootlog/ui/components/progress";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { t } from "@/i18n/messages";
import {
  optimizeMastery,
  TACTIC_FALLBACKS,
  type MasteryProposal,
} from "@/lib/fight/fight-optimizer";
import { randomSeed } from "@/lib/fight/fight-random";
import { startFightScorer } from "@/lib/fight/fight-scorer";
import type { Fighters } from "@/lib/fight/fight-run";
import { FightMasteryProposal } from "./fight-mastery-proposal";
import { FightOptimizerAction } from "./fight-optimizer-action";

type FightMasteryOptimizerProps = {
  fighters: Fighters | null;
  inputs: string;
};

type OptimizerRun = {
  readonly inputs: string;
  readonly proposal: MasteryProposal | null;
  readonly appliedTo: "pending" | string | null;
};

export function FightMasteryOptimizer({
  fighters,
  inputs,
}: FightMasteryOptimizerProps) {
  const { changeMastery, changeTactics } = useEquipmentSet();
  const queryClient = useQueryClient();
  const titleId = useId();
  const [progress, setProgress] = useState<number | null>(null);
  const [isLearning, setIsLearning] = useState(false);
  const [run, setRun] = useState<OptimizerRun | null>(null);
  const running = useRef<AbortController | null>(null);

  if (run?.appliedTo === "pending" && run.inputs !== inputs) {
    setRun({ ...run, appliedTo: inputs });
  } else if (
    run &&
    run.appliedTo !== "pending" &&
    (run.appliedTo ?? run.inputs) !== inputs
  ) {
    setRun(null);
  }

  const isApplied = run !== null && run.appliedTo !== null;
  const proposal = run?.proposal ?? null;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- abandons the running optimizer loop when its fight inputs change or the page unmounts
  useEffect(() => () => running.current?.abort(), [inputs]);

  const optimize = async () => {
    if (!fighters) return;

    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setRun(null);
    setProgress(0);

    const startedWith = inputs;

    const scorer = startFightScorer(
      controller.signal,
      setIsLearning,
      practiceRivals(queryClient),
    );

    const found = await optimizeMastery(fighters, {
      seed: randomSeed(),
      fallbacks: TACTIC_FALLBACKS,
      score: scorer.score,
      settle: scorer.settle,
      onProgress: setProgress,
    })
      .catch(() => null)
      .finally(scorer.close);

    if (running.current === controller) {
      running.current = null;
      setProgress(null);
    }

    if (controller.signal.aborted) return;

    setRun({ inputs: startedWith, proposal: found, appliedTo: null });
  };

  const apply = (found: MasteryProposal) => {
    if (run?.inputs !== inputs || run.appliedTo !== null) return;

    changeMastery(() => found.mastery);
    changeTactics((current) => withBattleAi(found.tactics, current.ai));
    setRun({ ...run, appliedTo: "pending" });
  };

  const skillName = (skillId: number) =>
    fighters?.mine.tactics.actives.find((skill) => skill.id === skillId)?.name;

  return (
    <SectionCard variant="band" aria-labelledby={titleId}>
      <SectionCardHeader
        variant="band"
        id={titleId}
        title={t("fightPage.optimizer.title")}
        description={t("fightPage.optimizer.description")}
        actions={
          <FightOptimizerAction
            isRunning={progress !== null}
            disabled={fighters === null}
            onStart={() => void optimize()}
            onCancel={() => running.current?.abort()}
          />
        }
      />
      <div className="flex flex-col gap-3 px-3 py-4 sm:px-4">
        {progress === null ? null : (
          <div className="flex flex-col gap-1.5">
            {isLearning ? (
              <span
                aria-live="polite"
                className="text-xs text-muted-foreground"
              >
                {t("fightPage.learning")}
              </span>
            ) : null}
            <Progress
              value={Math.round(progress * 100)}
              aria-label={t("fightPage.optimizer.progress")}
            />
          </div>
        )}
        {proposal ? (
          <FightMasteryProposal
            proposal={proposal}
            isApplied={isApplied}
            skillName={skillName}
            onApply={() => apply(proposal)}
          />
        ) : null}
      </div>
    </SectionCard>
  );
}
