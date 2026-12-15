import { t } from "@/i18n/messages";
import {
  CHARACTER_STAT_SECTIONS,
  formatCharacterStatLine,
} from "@/lib/character-stat-lines";
import type { CharacterStats } from "@/lib/character-stats";

const KEY_STATS = [
  "hp",
  "physical",
  "fire",
  "light",
  "frost",
  "attackSpeed",
  "critChance",
  "armor",
  "evadePoints",
];

const STAT_LINES = new Map(
  CHARACTER_STAT_SECTIONS.flatMap(({ lines }) =>
    lines.map((line) => [line.id, line] as const),
  ),
);

const KEY_STAT_LINES = KEY_STATS.flatMap((id) => STAT_LINES.get(id) ?? []);

export function SetPreviewStats({ stats }: { stats: CharacterStats }) {
  return (
    <dl className="grid max-w-80 grid-cols-[minmax(0,1fr)_auto] content-start gap-x-6 gap-y-1.5 text-sm">
      {KEY_STAT_LINES.flatMap((line) => {
        const stat = formatCharacterStatLine(stats, line);

        return line.always || stat.value !== 0
          ? [
              <div key={line.id} className="contents">
                <dt className="text-muted-foreground">
                  {t(`character.stats.${line.id}`)}
                </dt>
                <dd className="text-right font-medium whitespace-nowrap tabular-nums">
                  {stat.text}
                </dd>
              </div>,
            ]
          : [];
      })}
    </dl>
  );
}
