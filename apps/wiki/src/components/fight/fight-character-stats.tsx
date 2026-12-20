import { useId } from "react";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { t } from "@/i18n/messages";
import {
  CHARACTER_STAT_SECTIONS,
  formatCharacterStatLine,
} from "@/lib/character-stat-lines";
import type { CharacterStats } from "@/lib/character-stats";
import type { FighterProfile } from "@/lib/fight/fighter-profile";
import { FightVersusTable, type VersusSection } from "./fight-versus-table";

const statSections = (
  mine: CharacterStats,
  theirs: CharacterStats,
): VersusSection[] =>
  CHARACTER_STAT_SECTIONS.map((section) => ({
    id: section.id,
    title: t(`setStats.sections.${section.id}`),
    rows: section.lines.flatMap((line) => {
      const own = formatCharacterStatLine(mine, line);
      const other = formatCharacterStatLine(theirs, line);

      return line.always || own.value !== 0 || other.value !== 0
        ? [
            {
              id: line.id,
              label: t(`character.stats.${line.id}`),
              mine: own,
              theirs: other,
              better: "higher" as const,
            },
          ]
        : [];
    }),
  }));

const splitInTwo = (sections: VersusSection[]) => {
  const total = sections.reduce((sum, { rows }) => sum + rows.length, 0);
  let leftRows = 0;

  const splitAt = sections.findIndex(({ rows }) => {
    const before = leftRows;
    leftRows += rows.length;

    return (
      before > 0 &&
      Math.abs(total - 2 * leftRows) > Math.abs(total - 2 * before)
    );
  });

  return splitAt === -1
    ? [sections]
    : [sections.slice(0, splitAt), sections.slice(splitAt)];
};

export function FightCharacterStats({
  mine,
  opponent,
}: {
  mine: FighterProfile | null;
  opponent: FighterProfile | null;
}) {
  const headingId = useId();

  if (!mine || !opponent) return null;

  return (
    <SectionCard variant="band" aria-labelledby={headingId}>
      <SectionCardHeader
        variant="band"
        id={headingId}
        title={t("fightPage.characterStatsTitle")}
      />
      <SectionCardContent variant="band" className="@container">
        <div className="grid gap-x-8 @3xl:grid-cols-2">
          {splitInTwo(statSections(mine.stats, opponent.stats)).map(
            (column) => {
              const caption = column.map(({ title }) => title).join(", ");

              return (
                <div
                  key={caption}
                  className="not-first:[&_thead]:sr-only @3xl:not-first:[&_thead]:not-sr-only"
                >
                  <FightVersusTable caption={caption} sections={column} />
                </div>
              );
            },
          )}
        </div>
      </SectionCardContent>
    </SectionCard>
  );
}
