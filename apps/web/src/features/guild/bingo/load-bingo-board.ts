import { getGetBingoBoardQueryOptions } from "@lootlog/client/main";
import type { QueryClient } from "@tanstack/react-query";
import {
  rethrowNotFoundOrError,
  withRouteLoaderCancellation,
} from "@/lib/router/route-errors";
import { ensureRouteQueryData } from "@/lib/router/route-prefetch";

export const loadBingoBoard = ({
  abortController,
  context,
  params: { guildId, boardId },
}: {
  abortController: AbortController;
  context: { queryClient: QueryClient };
  params: { guildId: string; boardId: string };
}) =>
  withRouteLoaderCancellation(abortController, async () => {
    try {
      const { board } = await ensureRouteQueryData(
        context.queryClient,
        getGetBingoBoardQueryOptions({ guildId, boardId }),
      );

      return { board };
    } catch (error) {
      rethrowNotFoundOrError(error);
    }
  });
