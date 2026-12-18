import { DENSE_TEXT_CLASS } from "@lootlog/ui/lib/typography";
import { BandSection } from "@lootlog/ui/components/band-section";
import type { Battle } from "../lib/battle-types";
import { useId, type FC } from "react";
import { useTranslation } from "react-i18next";
import { BattleSummaryComposition } from "./battle-summary-composition";
import { BattleSummaryVersusRow } from "./battle-summary-versus-row";
import {
  BATTLE_SEGMENT_COLORS,
  BATTLE_TEXT_COLORS,
} from "../lib/battle-color-palette";
import {
  BATTLE_SUMMARY_METRICS,
  getBattleTeamSummaries,
} from "../lib/battle-team-summary";
import { formatNumber } from "@lootlog/domain/locale";
import { cn } from "cn";

export type BattleSummarySectionProps = {
  battle: Battle;
};

export const BattleSummarySection: FC<BattleSummarySectionProps> = ({
  battle,
}) => {
  const { t } = useTranslation();
  const id = useId();

  const { friendly, enemy, leftTeam, rightTeam, legendary } =
    getBattleTeamSummaries(battle);

  const friendlyLabel =
    leftTeam.length === 1 && leftTeam[0]
      ? leftTeam[0].name
      : t("battleUi.team.userTeam");

  const enemyLabel =
    rightTeam.length === 1 && rightTeam[0]
      ? rightTeam[0].name
      : t("battleUi.team.enemyTeam");

  const metrics = BATTLE_SUMMARY_METRICS.filter(
    (metric) => friendly.metrics[metric] > 0 || enemy.metrics[metric] > 0,
  );

  const getStatLabel = (key: string) => t(`battleUi.oneVsOne.stats.${key}`);

  const hasDamageComposition =
    friendly.damageSegments.length > 0 || enemy.damageSegments.length > 0;

  return (
    <BandSection id={id} title={t("battleUi.summary.title")} wide>
      <div
        className={cn(
          DENSE_TEXT_CLASS,
          "flex items-center justify-between gap-3 font-semibold wrap-anywhere",
        )}
      >
        <span className={BATTLE_TEXT_COLORS.team.friendly}>
          {friendlyLabel}
        </span>
        <span className={cn("text-right", BATTLE_TEXT_COLORS.team.enemy)}>
          {enemyLabel}
        </span>
      </div>

      <ul className="flex flex-col gap-2.5">
        {metrics.map((metric) => (
          <BattleSummaryVersusRow
            key={metric}
            label={t(`battleUi.summary.metrics.${metric}`)}
            friendlyValue={friendly.metrics[metric]}
            enemyValue={enemy.metrics[metric]}
          />
        ))}
      </ul>

      {legendary.length > 0 && (
        <div className="border-t border-sidebar-border pt-4">
          <table
            className={cn(DENSE_TEXT_CLASS, "w-full table-fixed tabular-nums")}
          >
            <caption className="pb-2 text-left font-medium text-muted-foreground">
              {t("battleUi.summary.legendaryActivations")}
            </caption>
            <colgroup>
              <col className="w-10" />
              <col />
              <col className="w-10" />
            </colgroup>
            <thead className="sr-only">
              <tr>
                <th scope="col">{friendlyLabel}</th>
                <th scope="col">
                  {t("battleUi.breakdowns.headers.bonusType")}
                </th>
                <th scope="col">{enemyLabel}</th>
              </tr>
            </thead>
            <tbody>
              {legendary.map((bonus) => (
                <tr key={bonus.key}>
                  <td
                    className={cn(
                      "py-1 font-semibold",
                      BATTLE_TEXT_COLORS.team.friendly,
                    )}
                  >
                    {formatNumber(bonus.friendly)}
                  </td>
                  <th
                    scope="row"
                    className="py-1 text-center font-normal wrap-anywhere"
                  >
                    {getStatLabel(bonus.key)}
                  </th>
                  <td
                    className={cn(
                      "py-1 text-right font-semibold",
                      BATTLE_TEXT_COLORS.team.enemy,
                    )}
                  >
                    {formatNumber(bonus.enemy)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {hasDamageComposition ? (
        <section className="flex flex-col gap-2 border-t border-sidebar-border pt-4">
          <h3
            className={cn(
              DENSE_TEXT_CLASS,
              "font-medium text-muted-foreground",
            )}
          >
            {t("battleUi.summary.damageComposition")}
          </h3>
          <BattleSummaryComposition
            colors={BATTLE_SEGMENT_COLORS.damage}
            getLabel={getStatLabel}
            segments={friendly.damageSegments}
            teamClassName={BATTLE_TEXT_COLORS.team.friendly}
            teamLabel={friendlyLabel}
          />
          <BattleSummaryComposition
            colors={BATTLE_SEGMENT_COLORS.damage}
            getLabel={getStatLabel}
            segments={enemy.damageSegments}
            teamClassName={BATTLE_TEXT_COLORS.team.enemy}
            teamLabel={enemyLabel}
          />
        </section>
      ) : null}
    </BandSection>
  );
};
