import { formatShare, formatTenths } from "@/components/fight/fight-stat-rows";
import { t } from "@/i18n/messages";
import type { DecisionComparison } from "@/lib/fight/fight-comparison";

type Props = {
  comparisons: readonly DecisionComparison[];
  actionName: (id: number) => string;
};

const note = "text-xs text-pretty text-muted-foreground";

export function DecisionComparisons({ comparisons, actionName }: Props) {
  return (
    <section className="flex flex-col gap-2 border-t border-border pt-3">
      <h3 className="font-medium">{t("buildFinder.comparison.title")}</h3>
      <p className={note}>{t("buildFinder.comparison.method")}</p>
      {comparisons.map(
        ({ turn, ownHp, enemyHp, runs, chosen, alternatives }) => (
          <section key={turn} className="flex flex-col gap-1 tabular-nums">
            <h4 className="text-sm font-medium">
              {t("buildFinder.comparison.state", {
                turn,
                own: formatTenths(ownHp),
                enemy: formatTenths(enemyHp),
                runs,
              })}
            </h4>
            <ul className="divide-y divide-border">
              {[chosen, ...alternatives].map((move) => {
                const selected = move === chosen;
                const name = actionName(move.action);
                const winner = move.verdict === "chosen" ? chosen : move;
                const other = winner === chosen ? move : chosen;

                return (
                  <li key={move.action} className="flex flex-col gap-1 py-2">
                    <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                      <span className="font-medium">
                        {selected
                          ? t("buildFinder.comparison.selected", { name })
                          : name}
                      </span>
                      <span>
                        {t("buildFinder.comparison.results", {
                          rate: formatShare(move.wins / runs),
                          wins: move.wins,
                          losses: move.losses,
                          draws: runs - move.wins - move.losses,
                        })}
                      </span>
                    </div>
                    <p className={note}>
                      {t("buildFinder.comparison.effect", {
                        damage: formatTenths(move.damage),
                        healing: formatTenths(move.healing),
                        cost:
                          move.resource && move.cost
                            ? t(`buildFinder.guide.${move.resource}`, {
                                cost: move.cost,
                              })
                            : t("buildFinder.comparison.free"),
                      })}
                      {move.armorLost > 0
                        ? " " +
                          t("buildFinder.comparison.armor", {
                            amount: formatTenths(move.armorLost),
                          })
                        : null}
                    </p>
                    <p className={note}>
                      {t("buildFinder.comparison.followUp", {
                        own: formatTenths(move.ownAfter),
                        enemy: formatTenths(move.enemyAfter),
                      })}
                    </p>
                    {!selected ? (
                      <p className="text-xs text-pretty">
                        {move.verdict === "uncertain"
                          ? t("buildFinder.comparison.uncertain")
                          : t(
                              winner.healing > other.healing
                                ? "buildFinder.comparison.moreHealing"
                                : winner.armorLost > other.armorLost
                                  ? "buildFinder.comparison.moreArmor"
                                  : winner.damage < other.damage
                                    ? "buildFinder.comparison.lessDamage"
                                    : "buildFinder.comparison.advantage",
                              {
                                name: actionName(winner.action),
                              },
                            )}{" "}
                        {t("buildFinder.comparison.paired", {
                          chosen: actionName(chosen.action),
                          gained: move.gained,
                          alternative: name,
                          lost: move.lost,
                        })}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ),
      )}
    </section>
  );
}
