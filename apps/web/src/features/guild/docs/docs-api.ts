import {
  getGetGuildDocumentQueryOptions,
  getGetGuildDocumentsQueryOptions,
  getGetGuildDocumentTrashQueryOptions,
  invalidateGetGuildDocument,
  invalidateGetGuildDocuments,
  invalidateGetGuildDocumentTrash,
} from "@lootlog/client/main";
import type { QueryClient } from "@tanstack/react-query";

export const guildDocsListQueryOptions = (guildId: string) =>
  getGetGuildDocumentsQueryOptions(
    { guildId },
    {
      query: {
        staleTime: 30_000,
      },
    },
  );

export const guildDocDetailQueryOptions = (guildId: string, docId: string) =>
  getGetGuildDocumentQueryOptions(
    { guildId, docId },
    {
      query: {
        staleTime: 30_000,
      },
    },
  );

export const guildDocsTrashQueryOptions = (guildId: string) =>
  getGetGuildDocumentTrashQueryOptions(
    { guildId },
    {
      query: {
        staleTime: 30_000,
      },
    },
  );

export const invalidateGuildDocsQueries = async (
  queryClient: QueryClient,
  guildId: string,
  docId?: string,
) => {
  await Promise.all([
    invalidateGetGuildDocuments(queryClient, { guildId }),
    invalidateGetGuildDocumentTrash(queryClient, { guildId }),
    docId && invalidateGetGuildDocument(queryClient, { guildId, docId }),
  ]);
};
