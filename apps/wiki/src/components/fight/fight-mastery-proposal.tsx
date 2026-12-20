import { Button } from "@lootlog/ui/components/button";
import { formatNumber } from "@lootlog/domain/locale";
import { t } from "@/i18n/messages";
import type { MasteryProposal } from "@/lib/fight/fight-optimizer";
import { masteryActionName } from "@/components/skills/basic-mastery-actions";
import { MasteryQueueList } from "@/components/skills/mastery-queue-list";
import { TacticRuleList } from "@/components/tactics/tactic-rule-list";
import { formatShare } from "./fight-stat-rows";

type FightMasteryProposalProps = {
  proposal: MasteryProposal;
  isApplied: boolean;
  skillName: (skillId: number) => string | undefined;
  onApply: () => void;
};

export function FightMasteryProposal({
  proposal,
  isApplied,
  skillName,
  onApply,
}: FightMasteryProposalProps) {
  const isBetter = proposal.improves;

  return (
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
              actionName={(action) => masteryActionName(action, skillName)}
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
              onClick={onApply}
            >
              {t("fightPage.optimizer.apply")}
            </Button>
          )}
        </>
      ) : null}
    </div>
  );
}
