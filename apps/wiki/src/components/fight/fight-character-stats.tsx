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
    <SectionCard variant="flat" aria-labelledby={headingId}>
      <SectionCardHeader
        id={headingId}
        title={t("fightPage.characterStatsTitle")}
      />
      <SectionCardContent className="@container">
        <div className="gap-x-8 @3xl:columns-2">
          {statSections(mine.stats, opponent.stats).map((section) => (
            <div
              key={section.id}
              className="break-inside-avoid not-first:[&_thead]:sr-only @3xl:not-first:[&_thead]:not-sr-only"
            >
              <FightVersusTable caption={section.title} sections={[section]} />
            </div>
          ))}
        </div>
      </SectionCardContent>
    </SectionCard>
  );
}
