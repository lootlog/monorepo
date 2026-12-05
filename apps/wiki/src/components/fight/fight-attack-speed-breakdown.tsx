import { formatDecimal } from "@lootlog/domain/locale";
import { t } from "@/i18n/messages";
import type { FighterSnapshot } from "@/lib/fight/fight-snapshot";

type BreakdownRow = { id: string; label: string; value: string; note?: string };

const sa = (value: number) => formatDecimal(Math.round(value * 100) / 100);

const percent = (value: number) =>
  `${formatDecimal(Math.round(value * 10) / 10)}%`;

const label = (key: string, values?: Record<string, string>) =>
  t(`fightPage.turn.speed.${key}`, values);

const when = (shown: boolean, row: () => BreakdownRow): BreakdownRow[] =>
  shown ? [row()] : [];

const breakdownRows = (
  fighter: FighterSnapshot,
  fighters: readonly FighterSnapshot[],
  nameOf: (index: number) => string,
): BreakdownRow[] => {
  const parts = fighter.attackSpeedParts;

  const inflictor =
    parts.enemySlowSource === null
      ? undefined
      : fighters[parts.enemySlowSource];

  const enemySlows = fighter.conditions.filter(
    (condition) => condition.id === "enemySlow",
  );

  return [
    { id: "base", label: label("base"), value: sa(parts.base) },
    ...when(parts.speedBonusPercent !== 0, () => ({
      id: "speedBonus",
      label: label("speedBonus"),
      value: `+${percent(parts.speedBonusPercent)}`,
    })),
    ...when(parts.adrenalinePercent > 0, () => ({
      id: "adrenaline",
      label: label("adrenaline"),
      value: `+${percent(parts.adrenalinePercent)}`,
    })),
    ...when(parts.skillSlowPercent > 0, () => ({
      id: "skillSlow",
      label: label("skillSlow"),
      value: `−${percent(parts.skillSlowPercent)}`,
    })),
    ...when(parts.critSlowPercent > 0, () => ({
      id: "critSlow",
      label: label("critSlow"),
      value: `−${percent(parts.critSlowPercent)}`,
    })),
    ...when(parts.poisonSlow > 0, () => ({
      id: "poisonSlow",
      label: label("poisonSlow"),
      value: `−${sa(parts.poisonSlow)} SA`,
    })),
    ...when(parts.frostSlow > 0, () => ({
      id: "frostSlow",
      label: label("frostSlow"),
      value: `−${sa(parts.frostSlow)} SA`,
      note:
        parts.poisonSlow > 0 &&
        parts.weaponSlow < parts.poisonSlow + parts.frostSlow
          ? label("sameSourceNote")
          : undefined,
    })),
    ...when(parts.enemySlowSource !== null, () => ({
      id: "enemySlow",
      label: label("enemySlow", {
        source: nameOf(parts.enemySlowSource ?? 0),
      }),
      value: `−${sa(parts.enemySlow)} SA`,
      note: [
        ...(inflictor
          ? [
              label("enemySlowParts", {
                items: sa(inflictor.inflictedSlow.items),
                skills: sa(inflictor.inflictedSlow.skills),
              }),
            ]
          : []),
        ...(enemySlows.length > 1 ? [label("strongestNote")] : []),
      ].join(" "),
    })),
    ...when(
      parts.slowResistance > 0 && parts.weaponSlow + parts.enemySlow > 0,
      () => ({
        id: "slowResistance",
        label: label("slowResistance"),
        value: percent(parts.slowResistance),
        note: label("slowResistanceNote"),
      }),
    ),
    ...when(parts.floored, () => ({
      id: "floor",
      label: label("floor"),
      value: `${sa(parts.base / 3)} SA`,
      note: label("floorNote"),
    })),
    { id: "result", label: label("result"), value: sa(fighter.attackSpeed) },
  ];
};

export function FightAttackSpeedBreakdown({
  fighter,
  fighters,
  nameOf,
}: {
  fighter: FighterSnapshot;
  fighters: readonly FighterSnapshot[];
  nameOf: (index: number) => string;
}) {
  return (
    <dl className="flex flex-col gap-1.5 text-xs">
      {breakdownRows(fighter, fighters, nameOf).map((row) => (
        <div key={row.id} className="flex flex-col">
          <div className="flex items-baseline gap-3">
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd className="ml-auto font-medium text-foreground tabular-nums">
              {row.value}
            </dd>
          </div>
          {row.note ? (
            <dd className="text-pretty text-muted-foreground">{row.note}</dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}
