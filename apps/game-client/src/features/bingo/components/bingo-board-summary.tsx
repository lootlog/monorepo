import type { BingoBoardDetailResponseDto } from "@lootlog/client/main";
import { useTranslation } from "@/i18n/translation";

type BingoBoardSummaryProps = {
  readonly detail: BingoBoardDetailResponseDto;
};

export const BingoBoardSummary = ({ detail }: BingoBoardSummaryProps) => {
  const { t } = useTranslation("bingo");

  const viewerRank =
    detail.leaderboard.find(
      (entry) => entry.member.id === detail.viewerMemberId,
    )?.rank ?? null;

  return (
    <div className="ll:flex ll:flex-wrap ll:items-center ll:justify-between ll:gap-1 ll:rounded ll:border ll:border-white/10 ll:bg-black/30 ll:px-2 ll:py-1 ll:text-[10px]">
      <span className="ll:truncate ll:font-semibold ll:text-white">
        {detail.board.name}
      </span>
      <span className="ll:text-white/75">
        {t("summary.tiles", {
          done: detail.board.viewerCompletedTiles,
          total: detail.board.size * detail.board.size,
        })}{" "}
        ·{" "}
        {t("summary.lines", {
          count: detail.board.viewerCompletedLines,
        })}{" "}
        ·{" "}
        {t("summary.points", {
          points: detail.board.viewerTotalPoints,
        })}
        {viewerRank !== null
          ? ` · ${t("summary.rank", { rank: viewerRank })}`
          : ""}
      </span>
    </div>
  );
};
