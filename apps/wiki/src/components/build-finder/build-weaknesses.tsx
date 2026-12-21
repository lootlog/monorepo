import { t } from "@/i18n/messages";
import type { FightGuide } from "@/lib/fight/fight-guide";

type Props = {
  guide: FightGuide;
  actionName: (id: number) => string;
};

export function BuildWeaknesses({ guide, actionName }: Props) {
  const { shortage, losses, runs } = guide;

  const [decision] =
    guide.comparisons
      ?.flatMap(({ turn, chosen, runs, alternatives }) =>
        alternatives
          .filter((move) => move.verdict === "alternative")
          .map((move) => ({
            turn,
            chosen: chosen.action,
            better: move.action,
            extra: move.wins - chosen.wins,
            runs,
          })),
      )
      .sort((a, b) => b.extra / b.runs - a.extra / a.runs) ?? [];

  if (!decision && !shortage) return null;

  return (
    <section className="flex flex-col gap-1">
      <h3 className="font-medium">{t("buildFinder.weaknesses.title")}</h3>
      {decision ? (
        <p className="text-pretty">
          {t("buildFinder.weaknesses.decision", {
            turn: decision.turn,
            better: actionName(decision.better),
            chosen: actionName(decision.chosen),
            extra: decision.extra,
            runs: decision.runs,
          })}
        </p>
      ) : null}
      {shortage && losses ? (
        <>
          <p className="text-pretty">
            {t(`buildFinder.weaknesses.${shortage.resource}`, {
              name: actionName(shortage.action),
              fights: shortage.fights,
              losses,
              runs,
            })}
          </p>
          <p className="text-xs text-pretty text-muted-foreground">
            {t("buildFinder.weaknesses.caution")}
          </p>
        </>
      ) : null}
    </section>
  );
}
