import { cn } from "cn";
import { BATTLE_TEXT_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { useFighterNames } from "@/lib/fight/fight-names";
import { OVERLINE_CLASS } from "@lootlog/ui/lib/overline";

type VersusCell = { value: number; text: string };

export type VersusRow = {
  id: string;
  label: string;
  mine: VersusCell;
  theirs: VersusCell;
  better?: "higher" | "lower";
};

export type VersusSection = {
  id: string;
  title: string;
  rows: readonly VersusRow[];
};

export const leads = (
  own: number,
  other: number,
  better: VersusRow["better"],
) => {
  if (better === undefined) return false;

  return better === "higher" ? own > other : own < other;
};

const CELL_CLASS =
  "py-[3px] pl-3 text-right align-top break-words tabular-nums";

function valueClass(isLeading: boolean, teamClass: string) {
  return isLeading ? cn("font-semibold", teamClass) : "text-foreground/80";
}

export function FightVersusTable({
  caption,
  sections,
}: {
  caption: string;
  sections: readonly VersusSection[];
}) {
  const names = useFighterNames();

  return (
    <table className="w-full text-[0.8125rem]">
      <caption className="sr-only">{caption}</caption>
      <colgroup>
        <col />
        <col className="w-24" />
        <col className="w-24" />
      </colgroup>
      <thead>
        <tr className="text-xs">
          <td />
          <th
            scope="col"
            className={cn(
              "max-w-36 truncate pb-1 pl-3 text-right align-bottom font-semibold",
              BATTLE_TEXT_COLORS.team.friendly,
            )}
          >
            {names.mine}
          </th>
          <th
            scope="col"
            className={cn(
              "max-w-36 truncate pb-1 pl-3 text-right align-bottom font-semibold",
              BATTLE_TEXT_COLORS.team.enemy,
            )}
          >
            {names.opponent}
          </th>
        </tr>
      </thead>
      {sections
        .filter((section) => section.rows.length > 0)
        .map((section) => (
          <tbody key={section.id}>
            <tr>
              <th
                scope="colgroup"
                colSpan={3}
                className={cn(
                  "border-b border-border/50 pt-3 pb-1 text-left",
                  OVERLINE_CLASS,
                )}
              >
                {section.title}
              </th>
            </tr>
            {section.rows.map((row) => (
              <tr key={row.id} className="hover:bg-accent/35">
                <th
                  scope="row"
                  className="py-[3px] text-left align-top font-normal text-muted-foreground"
                >
                  {row.label}
                </th>
                <td
                  className={cn(
                    CELL_CLASS,
                    valueClass(
                      leads(row.mine.value, row.theirs.value, row.better),
                      BATTLE_TEXT_COLORS.team.friendly,
                    ),
                  )}
                >
                  {row.mine.text}
                </td>
                <td
                  className={cn(
                    CELL_CLASS,
                    valueClass(
                      leads(row.theirs.value, row.mine.value, row.better),
                      BATTLE_TEXT_COLORS.team.enemy,
                    ),
                  )}
                >
                  {row.theirs.text}
                </td>
              </tr>
            ))}
          </tbody>
        ))}
    </table>
  );
}
