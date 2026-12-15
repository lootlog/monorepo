import { Sparkles, Square } from "lucide-react";
import { withBattleAi } from "@lootlog/domain/battle-tactics";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@lootlog/ui/components/button";
import { Progress } from "@lootlog/ui/components/progress";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { formatNumber } from "@lootlog/domain/locale";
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
import { masteryActionName } from "@/components/skills/basic-mastery-actions";
import { MasteryQueueList } from "@/components/skills/mastery-queue-list";
import { TacticRuleList } from "@/components/tactics/tactic-rule-list";
import { formatShare } from "./fight-stat-rows";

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

    const scorer = startFightScorer(controller.signal, setIsLearning);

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

  const isBetter = proposal?.improves ?? false;

  const skillName = (skillId: number) =>
    fighters?.mine.tactics.actives.find((skill) => skill.id === skillId)?.name;

  return (
    <SectionCard variant="band" aria-labelledby={titleId}>
      <SectionCardHeader
        variant="band"
        id={titleId}
        title={t("fightPage.optimizer.title")}
        description={t("fightPage.optimizer.description")}
      />
      <div className="flex flex-col gap-3 px-3 py-4 sm:px-4">
        {progress === null ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="self-start"
            disabled={fighters === null}
            onClick={() => void optimize()}
          >
            <Sparkles aria-hidden="true" />
            {t("fightPage.optimizer.start")}
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <div className="flex flex-1 flex-col gap-1.5">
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
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => running.current?.abort()}
            >
              <Square aria-hidden="true" />
              {t("fightPage.cancel")}
            </Button>
          </div>
        )}
        {proposal ? (
          <div aria-live="polite" className="flex flex-col gap-2 text-sm">
            <p className="text-pretty">
              {isBetter
                ? t("fightPage.optimizer.result", {
                    current: formatShare(proposal.currentWinRate),
                    proposed: formatShare(proposal.winRate),
                    runs: formatNumber(proposal.runs),
                  })
                : t("fightPage.optimizer.noBetter", {
                    current: formatShare(proposal.currentWinRate),
                    runs: formatNumber(proposal.runs),
                  })}
            </p>
            {isBetter ? (
              <>
                {proposal.tactics.rules.length > 0 ? (
                  <TacticRuleList
                    label={t("fightPage.optimizer.proposedRules")}
                    rules={proposal.tactics.rules}
                    actionName={(action) =>
                      masteryActionName(action, skillName)
                    }
                  />
                ) : null}
                <MasteryQueueList
                  label={t("fightPage.optimizer.proposedQueue")}
                  actions={proposal.mastery.actions}
                  skillName={skillName}
                />
                <p className="text-xs text-muted-foreground">
                  {t(`buildFinder.fallback.${proposal.tactics.fallback}`)}
                </p>
                {isApplied ? (
                  <p className="text-xs text-muted-foreground">
                    {t("fightPage.optimizer.applied")}
                  </p>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    className="self-start"
                    onClick={() => apply(proposal)}
                  >
                    {t("fightPage.optimizer.apply")}
                  </Button>
                )}
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </SectionCard>
  );
}
