import {
  invalidateGetBingoBoard,
  invalidateListBingoBoards,
} from "@lootlog/client/main";
import type { QueryClient } from "@tanstack/react-query";

export const invalidateBingoBoardQueries = async (
  queryClient: QueryClient,
  pathParams: { guildId: string; boardId: string },
) => {
  await Promise.all([
    invalidateListBingoBoards(queryClient, { guildId: pathParams.guildId }),
    invalidateGetBingoBoard(queryClient, pathParams),
  ]);
};
