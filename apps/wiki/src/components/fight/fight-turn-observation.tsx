import { formatNumber } from "@lootlog/domain/locale";
import { t } from "@/i18n/messages";
import type { ObservedOpponent } from "@/lib/fight/fight-opponent-model";

type FightTurnObservationProps = {
  observation: NonNullable<ObservedOpponent>;
};

export function FightTurnObservation({
  observation,
}: FightTurnObservationProps) {
  const { mana, energy, hasPrior, casts } = observation;

  return (
    <div className="flex flex-col gap-1 text-muted-foreground">
      {observation.style && (
        <p>{t(`battleAi.observedStyle.${observation.style}`)}</p>
      )}
      {observation.armor !== undefined && (
        <p>
          {t("battleAi.armorEstimate", {
            armor: formatNumber(observation.armor),
          })}
        </p>
      )}
      {observation.broken && <p>{t("battleAi.armorBroken")}</p>}
      {observation.hitShare !== undefined && (
        <p>
          {t("battleAi.recentHits", {
            percent: observation.hitShare,
          })}
        </p>
      )}
      {observation.threat > 0 && (
        <p>
          {t("battleAi.threatEstimate", {
            damage: formatNumber(observation.threat),
          })}
        </p>
      )}

      {(hasPrior || mana !== 0 || energy !== 0) && (
        <p>
          {t(
            hasPrior ? "battleAi.resourceEstimate" : "battleAi.resourceChange",
            { mana: formatNumber(mana), energy: formatNumber(energy) },
          )}
        </p>
      )}
      {casts.length > 0 && (
        <>
          <p>{t("battleAi.predictedAvailability")}</p>
          <ul className="list-inside list-disc">
            {casts.map(({ id, name, wait, funded }) => (
              <li key={id}>
                {wait > 0
                  ? t("battleAi.predictedDelay", { name, turns: wait })
                  : t(
                      funded
                        ? "battleAi.predictedReady"
                        : "battleAi.predictedShortage",
                      { name },
                    )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
