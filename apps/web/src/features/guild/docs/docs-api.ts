import {
  getGetGuildDocumentQueryKey,
  getGetGuildDocumentQueryOptions,
  getGetGuildDocumentsQueryKey,
  getGetGuildDocumentsQueryOptions,
  getGetGuildDocumentTrashQueryKey,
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
        queryKey: getGetGuildDocumentsQueryKey({ guildId }),
        staleTime: 30_000,
      },
    },
  );

export const guildDocDetailQueryOptions = (guildId: string, docId: string) =>
  getGetGuildDocumentQueryOptions(
    { guildId, docId },
    {
      query: {
        queryKey: getGetGuildDocumentQueryKey({ guildId, docId }),
        staleTime: 30_000,
      },
    },
  );

export const guildDocsTrashQueryOptions = (guildId: string) =>
  getGetGuildDocumentTrashQueryOptions(
    { guildId },
    {
      query: {
        queryKey: getGetGuildDocumentTrashQueryKey({ guildId }),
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
