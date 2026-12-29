import { createFileRoute } from "@tanstack/react-router";
import { loadBingoBoard } from "@/features/guild/bingo/load-bingo-board";
import { BingoDetailPage } from "@/features/guild/bingo/bingo-detail-page";
import { BingoDetailSkeleton } from "@/features/guild/bingo/bingo-detail-skeleton";
import { parseBingoBoardSearch } from "@/features/guild/bingo/bingo-board-search";
import { getBingoBoardName } from "@/features/guild/bingo/bingo-route-navigation";
import { ROUTES } from "@/config/routes";

function BingoDetailRoute() {
  const { boardId } = Route.useParams();
  const { member } = Route.useSearch();

  return <BingoDetailPage boardId={boardId} inspectedMemberId={member} />;
}

export const Route = createFileRoute(
  "/_authenticated/$guildId/bingo_/$boardId",
)({
  staticData: {
    navigation: ({ t, match }) => {
      const name = getBingoBoardName(match);

      return {
        ancestors: [
          {
            label: t("bingo.title"),
            path: ROUTES.guild.bingo.base(match.params?.guildId ?? ""),
          },
        ],
        label: name ?? t("bingo.board.fallbackTitle"),
        documentContext: name,
      };
    },
  },
  validateSearch: parseBingoBoardSearch,
  component: BingoDetailRoute,
  pendingComponent: BingoDetailSkeleton,
  loader: loadBingoBoard,
});
