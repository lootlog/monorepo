import { formatNumber } from "@lootlog/domain/locale";
import { BATTLE_SUMMARY_METRICS } from "@lootlog/battle-ui/lib/battle-team-summary";
import {
  Cross,
  EyeOff,
  Flame,
  HeartPulse,
  Skull,
  Sparkles,
  Swords,
  Zap,
} from "lucide-react";
import { getFixedT } from "@/i18n/translation";
import type { BattleSummary } from "./battle-summary-model";
import { usePvpRecordsStore } from "@/store/pvp-records.store";

const t = getFixedT("battleSummary");

const icons = {
  legbonVerycrit: Zap,
  legbonHolytouch: Cross,
  legbonAnguish: Flame,
  legbonGlare: EyeOff,
  legbonLastheal: HeartPulse,
  legbonCleanse: Sparkles,
  legbonCurse: Skull,
};

export function BattleSummaryStats({
  summary,
  expanded,
  opponentId,
}: {
  summary: BattleSummary;
  expanded: boolean;
  opponentId: number | null;
}) {
  const record = usePvpRecordsStore((state) =>
    opponentId === null ? undefined : state.records.get(opponentId),
  );

  const { legendary, friendly, enemy, own, ranking } = summary;

  return (
    <div className="ll:flex ll:flex-col ll:gap-1">
      <div className="ll:flex ll:items-center ll:gap-2">
        <strong className="ll:min-w-0 ll:truncate">{summary.opponent}</strong>
        <span className="ll:ml-auto ll:shrink-0 ll:text-muted-foreground">
          {t("turns", { turns: summary.turns })}
        </span>
        {record && (
          <span className="ll:shrink-0" title={t("record")}>
            {t("recordScore", { wins: record.wins, losses: record.losses })}
          </span>
        )}
      </div>
      {!expanded && (
        <div className="ll:flex ll:flex-wrap ll:items-center ll:gap-2">
          <span
            className="ll:flex ll:items-center ll:gap-1"
            title={t("damageDealt")}
          >
            <Swords size={13} aria-label={t("damageDealt")} />
            <span className="ll:text-emerald-300">
              {formatNumber(friendly.damageDealt)}
            </span>{" "}
            :{" "}
            <span className="ll:text-red-300">
              {formatNumber(enemy.damageDealt)}
            </span>
          </span>
          {legendary.map(({ key, friendly, enemy }) => {
            const Icon = icons[key];

            return (
              <span
                key={key}
                className="ll:flex ll:items-center ll:gap-0.5"
                title={t(key)}
              >
                <Icon
                  className="ll:text-amber-300"
                  size={13}
                  aria-label={t(key)}
                />
                {friendly}:{enemy}
              </span>
            );
          })}
          {!legendary.length && (
            <span className="ll:text-muted-foreground">{t("noBonuses")}</span>
          )}
        </div>
      )}
      {expanded && (
        <>
          <table className="ll:-mx-px ll:w-[calc(100%+2px)] ll:border-collapse ll:text-right ll:text-xs">
            <thead className="ll:text-muted-foreground">
              <tr>
                <th className="ll:text-left">{t("stat")}</th>
                {own && <th>{t("me")}</th>}
                <th className="ll:text-emerald-300">
                  {t(own ? "team" : "me")}
                </th>
                <th className="ll:text-red-300">{t("enemy")}</th>
              </tr>
            </thead>
            <tbody>
              {BATTLE_SUMMARY_METRICS.map((metric) => (
                <tr key={metric}>
                  <td className="ll:text-left">{t(metric)}</td>
                  {own && <td>{formatNumber(own[metric])}</td>}
                  <td>{formatNumber(friendly[metric])}</td>
                  <td>{formatNumber(enemy[metric])}</td>
                </tr>
              ))}
              {legendary.map(({ key, friendly, enemy }) => (
                <tr key={key}>
                  <td
                    className="ll:text-left ll:text-amber-300"
                    colSpan={own ? 2 : 1}
                  >
                    {t(key)}
                  </td>
                  <td>{friendly}</td>
                  <td>{enemy}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {record && (
            <div className="ll:flex ll:flex-wrap ll:gap-1 ll:items-center">
              {t("record")} · {Math.round(record.winRate)}%{" "}
              {record.recent.toReversed().map((result, index) => (
                <span
                  key={index}
                  className={
                    result === "WIN"
                      ? "ll:text-emerald-300"
                      : result === "LOSS"
                        ? "ll:text-red-300"
                        : "ll:text-muted-foreground"
                  }
                >
                  {t(result, { ns: "pvpMarkers" })}
                </span>
              ))}
              {record.stale && (
                <span className="ll:basis-full ll:text-amber-300">
                  {t("stale", { ns: "pvpMarkers" })}
                </span>
              )}
            </div>
          )}
          {ranking.length > 0 && (
            <>
              <strong>{t("ranking")}</strong>
              <ol className="ll:m-0 ll:list-none ll:p-0">
                {ranking.map((row, index) => (
                  <li
                    key={row.name}
                    data-own={row.own}
                    className="ll:flex ll:gap-1 ll:rounded-sm ll:px-1 ll:data-[own=true]:bg-emerald-400/15"
                  >
                    <span className="ll:w-4 ll:shrink-0 ll:text-right">
                      {index + 1}.
                    </span>
                    <span
                      className={
                        row.friendly ? "ll:text-emerald-300" : "ll:text-red-300"
                      }
                    >
                      {row.name} {row.own && t("me")}
                    </span>
                    <span className="ll:ml-auto ll:shrink-0">
                      {formatNumber(row.damageDealt)}
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </>
      )}
    </div>
  );
}
