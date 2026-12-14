import { formatNumber } from "@lootlog/domain/locale";
import type {
  BuildSearchEntry,
  BuildSearchFighter,
} from "@/contexts/build-search-context";
import { t } from "@/i18n/messages";

type BuildSearchTileDetailsProps = {
  entry: BuildSearchEntry;
};

const SCOPE = ["equipment", "skills", "mastery"] as const;

const SIDE_NAMES = {
  mine: "fightPage.myName",
  opponent: "fightPage.opponentName",
} as const;

const fighterName = ({ profession, level }: BuildSearchFighter) =>
  [
    profession
      ? t(`filters.professions.${profession}`)
      : t("buildFinder.tile.noProfession"),
    level ?? "",
  ]
    .join(" ")
    .trim();

const startTime = (startedAt: number) =>
  new Date(startedAt).toLocaleTimeString("pl-PL", {
    hour: "2-digit",
    minute: "2-digit",
  });

export function BuildSearchTileDetails({ entry }: BuildSearchTileDetailsProps) {
  const scope = SCOPE.flatMap((part) =>
    entry.settings[part] ? [t(`buildFinder.summary.scopeParts.${part}`)] : [],
  ).join(", ");

  return (
    <>
      <span className="flex min-w-0 items-baseline gap-1.5 text-sm">
        <span className="shrink-0 rounded-sm bg-muted px-1 text-[0.6875rem] font-medium text-muted-foreground uppercase">
          {t(SIDE_NAMES[entry.side])}
        </span>
        <span className="truncate">
          <span className="font-medium">{fighterName(entry.searched)}</span>
          <span className="text-muted-foreground">
            {` ${t("buildFinder.tile.versus")} `}
          </span>
          {entry.rival
            ? fighterName(entry.rival)
            : t("buildFinder.tile.references")}
        </span>
      </span>
      <span className="line-clamp-2 text-xs text-muted-foreground first-letter:uppercase">
        {[
          scope,
          t("buildFinder.tile.runs", {
            runs: formatNumber(entry.settings.runs),
          }),
          startTime(entry.startedAt),
        ].join(" · ")}
      </span>
    </>
  );
}
