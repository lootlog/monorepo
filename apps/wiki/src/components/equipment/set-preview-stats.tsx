import { OVERLINE_CLASS } from "@lootlog/ui/lib/overline";
import { t } from "@/i18n/messages";
import {
  CHARACTER_STAT_SECTIONS,
  formatCharacterStatLine,
} from "@/lib/character-stat-lines";
import type { CharacterStats } from "@/lib/character-stats";

export function SetPreviewStats({ stats }: { stats: CharacterStats }) {
  return (
    <div className="columns-1 gap-x-8 @md:columns-2 @3xl:columns-3">
      {CHARACTER_STAT_SECTIONS.map((section) => {
        const lines = section.lines.flatMap((line) => {
          const stat = formatCharacterStatLine(stats, line);

          return line.always || stat.value !== 0 ? [{ line, stat }] : [];
        });

        return (
          <section
            key={section.id}
            className="mb-5 break-inside-avoid last:mb-0"
            aria-label={t(`setStats.sections.${section.id}`)}
          >
            <h3 className={OVERLINE_CLASS}>
              {t(`setStats.sections.${section.id}`)}
            </h3>
            <dl className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 text-sm">
              {lines.map(({ line, stat }) => (
                <div key={line.id} className="contents">
                  <dt className="truncate text-muted-foreground">
                    {t(`character.stats.${line.id}`)}
                  </dt>
                  <dd className="text-right font-medium whitespace-nowrap tabular-nums">
                    {stat.text}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        );
      })}
    </div>
  );
}
