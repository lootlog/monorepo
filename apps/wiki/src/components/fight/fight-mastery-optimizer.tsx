import { Sparkles, Square } from "lucide-react";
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
  type MasteryProposal,
} from "@/lib/fight/fight-optimizer";
import type { Fighters } from "@/lib/fight/fight-run";
import { basicMasteryAction } from "@/components/skills/basic-mastery-actions";
import { formatShare } from "./fight-stat-rows";

type FightMasteryOptimizerProps = {
  fighters: Fighters | null;
};

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

export function FightMasteryOptimizer({
  fighters,
}: FightMasteryOptimizerProps) {
  const { changeMastery, changeTactics } = useEquipmentSet();
  const titleId = useId();
  const [progress, setProgress] = useState<number | null>(null);
  const [proposal, setProposal] = useState<MasteryProposal | null>(null);
  const [isApplied, setApplied] = useState(false);
  const running = useRef<AbortController | null>(null);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- stops the running optimizer loop when the page unmounts
  useEffect(() => () => running.current?.abort(), []);

  const nameOf = (action: number) => {
    const basic = basicMasteryAction(action);

    if (basic) return t(basic.name);

    return (
      fighters?.mine.tactics.actives.find((skill) => skill.id === action)
        ?.name ?? t("skills.mastery.unknown")
    );
  };

  const optimize = async () => {
    if (!fighters) return;

    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setProposal(null);
    setApplied(false);
    setProgress(0);

    const found = await optimizeMastery(fighters, {
      seed: randomSeed(),
      signal: controller.signal,
      onProgress: setProgress,
    });

    if (running.current === controller) {
      running.current = null;
      setProgress(null);
    }

    setProposal(found);
  };

  const apply = (found: MasteryProposal) => {
    changeMastery(() => found.mastery);
    changeTactics(() => found.tactics);
    setApplied(true);
  };

  const isBetter = proposal?.improves ?? false;

  return (
    <SectionCard aria-labelledby={titleId}>
      <SectionCardHeader
        id={titleId}
        title={t("fightPage.optimizer.title")}
        description={t("fightPage.optimizer.description")}
      />
      <div className="flex flex-col gap-3 p-3">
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
            <Progress
              value={Math.round(progress * 100)}
              aria-label={t("fightPage.optimizer.progress")}
              className="flex-1"
            />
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
                <ol
                  aria-label={t("fightPage.optimizer.proposedQueue")}
                  className="flex flex-wrap gap-1 text-xs"
                >
                  {proposal.mastery.actions.map((action, index) => (
                    <li
                      key={`${index}-${action}`}
                      className="rounded-md border border-border px-1.5 py-0.5 tabular-nums"
                    >
                      {index + 1}. {nameOf(action)}
                    </li>
                  ))}
                </ol>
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
