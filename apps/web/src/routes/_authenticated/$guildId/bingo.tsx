import { createFileRoute } from "@tanstack/react-router";
import { getListBingoBoardsQueryOptions } from "@lootlog/client/main";
import { BingoListPage } from "@/features/guild/bingo/bingo-list-page";
import { prefetchRouteQuery } from "@/lib/router/route-prefetch";

export const Route = createFileRoute("/_authenticated/$guildId/bingo")({
  staticData: {
    navigation: ({ t }) => ({ label: t("bingo.title") }),
  },
  component: BingoListPage,
  loader: async ({ context, params }) => {
    void prefetchRouteQuery(
      context.queryClient,
      getListBingoBoardsQueryOptions({
        guildId: params.guildId,
      }),
    );

    return null;
  },
});
