import { useState } from "react";
import { isEqual } from "es-toolkit";
import { useShallow } from "zustand/react/shallow";
import {
  replaceEqualDeep,
  useQueries,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import { CHAT_QUERY_GC_TIME_MS } from "@/features/chat/chat.constants";
import { mergeChatMessageHistories } from "@/features/chat/chat.helpers";
import { getGuildMembersSummaryQueryOptions } from "@/hooks/api/guild-members-summary-query";
import {
  getChatMessages,
  getGetChatMessagesQueryKey,
  getGetCurrentMemberQueryKey,
  getCurrentMember,
  getGetGuildRolesQueryKey,
  getGuildRoles,
  type ChatMessageResponseDto as ChatMessageType,
  type MemberSummaryResponseDto as GuildMember,
  type NullableMemberResponseDto,
  type RoleResponseDto,
} from "@lootlog/client/main";

import {
  getGuildIds,
  mapGuildMembersByUserId,
  type GuildIdentity,
} from "@/lib/api/generated-helpers";

import {
  areChatMentionContextsEqual,
  buildChatMentionContext,
  getChatCharacterNames,
  hasChatMentionToken,
  type ChatMentionContext,
} from "@/features/chat/chat-mentions.helpers";
import type { AsyncResourceState } from "@/types/async-resource-state";
import { applyCurrentChatAccess } from "../chat-access-policy";
import { shareById } from "@/lib/share-by-id";
import { useRealtimeSnapshotReady } from "@/contexts/socket-context";

type UseChatGuildDataOptions = {
  currentCharacterNick: string;
  guilds?: GuildIdentity[];
  selectedGuildId?: string;
};

type MentionContextInput = {
  currentCharacterNick: string;
  currentMember?: NullableMemberResponseDto | null;
  members?: GuildMember[];
  characterNames: string[];
  roles?: RoleResponseDto[];
};

type MentionContextCacheEntry = MentionContextInput & {
  context: ChatMentionContext;
};

type MentionContextCache = Map<string, MentionContextCacheEntry>;

const getStableChatMentionContext = (
  mentionContextCache: MentionContextCache,
  guildId: string,
  input: MentionContextInput,
): ChatMentionContext => {
  const cached = mentionContextCache.get(guildId);

  if (
    cached &&
    cached.currentCharacterNick === input.currentCharacterNick &&
    cached.currentMember === input.currentMember &&
    cached.members === input.members &&
    isEqual(cached.characterNames, input.characterNames) &&
    cached.roles === input.roles
  ) {
    return cached.context;
  }

  const nextContext = buildChatMentionContext(input);

  const context =
    cached && areChatMentionContextsEqual(cached.context, nextContext)
      ? cached.context
      : nextContext;

  mentionContextCache.set(guildId, { ...input, context });

  return context;
};

const EMPTY_MESSAGES: ChatMessageType[] = [];

const getGuildIdsToLoad = (
  guildIds: string[],
  selectedGuildId: string | undefined,
) => {
  if (selectedGuildId === "all") return guildIds;

  if (!selectedGuildId) return [];

  return [selectedGuildId];
};

const reconcileChatMessageRefetch = ({
  cachedMessagesAfterRequest,
  cachedMessagesBeforeRequest,
  serverMessages,
}: {
  cachedMessagesAfterRequest?: ChatMessageType[];
  cachedMessagesBeforeRequest?: ChatMessageType[];
  serverMessages: ChatMessageType[];
}) => {
  const messagesBeforeRequestById = new Map(
    cachedMessagesBeforeRequest?.map((message) => [message.id, message]),
  );

  const messageIdsAfterRequest = new Set(
    cachedMessagesAfterRequest?.map((message) => message.id),
  );

  const removedMessageIds = new Set(
    cachedMessagesBeforeRequest?.flatMap((message) =>
      messageIdsAfterRequest.has(message.id) ? [] : [message.id],
    ),
  );

  const messagesChangedDuringRequest =
    cachedMessagesAfterRequest?.filter(
      (message) => messagesBeforeRequestById.get(message.id) !== message,
    ) ?? [];

  return mergeChatMessageHistories(
    serverMessages.filter((message) => !removedMessageIds.has(message.id)),
    messagesChangedDuringRequest,
  );
};

const combineData = <Data>(results: UseQueryResult<Data>[]) =>
  results.map((result) => result.data);

const summarizeMessageQueries = (
  results: UseQueryResult<ChatMessageType[]>[],
) => ({
  failed: results.map((result) => result.isError),
  firstError: results.find((result) => result.isError)?.error ?? null,
  pending: results.some((result) => result.isPending || result.isFetching),
  fetching: results.some((result) => result.isFetching),
});

const useChatGuildLookups = (
  guildIdsToLoad: string[],
  histories: (ChatMessageType[] | undefined)[],
) => {
  const members = useQueries({
    queries: guildIdsToLoad.map((guildId) =>
      getGuildMembersSummaryQueryOptions({ guildId }),
    ),
    combine: combineData,
  });

  const messagesByGuildId = Object.fromEntries(
    guildIdsToLoad.map((guildId, index) => [
      guildId,
      histories[index] ?? EMPTY_MESSAGES,
    ]),
  );

  const membersByGuildId = Object.fromEntries(
    guildIdsToLoad.map((guildId, index) => [
      guildId,
      mapGuildMembersByUserId(members[index]),
    ]),
  );

  return { members, messagesByGuildId, membersByGuildId };
};

export const useChatGuildData = ({
  currentCharacterNick,
  guilds,
  selectedGuildId,
}: UseChatGuildDataOptions) => {
  const queryClient = useQueryClient();
  const snapshotReady = useRealtimeSnapshotReady();
  const guildIds = getGuildIds(guilds);

  const selectGuilds = useShallow((ids: string[]) =>
    getGuildIdsToLoad(ids, selectedGuildId),
  );

  const guildIdsToLoad = selectGuilds(guildIds);
  const [mentionContextCache] = useState<MentionContextCache>(() => new Map());

  const results = useQueries({
    queries: guildIdsToLoad.map((guildId) => {
      const queryKey = getGetChatMessagesQueryKey({ guildId });

      return {
        queryKey,
        queryFn: async ({ signal }) => {
          const cachedMessagesBeforeRequest =
            queryClient.getQueryData<ChatMessageType[]>(queryKey);

          const serverMessages = await getChatMessages(
            {
              guildId,
            },
            { signal },
          );

          const cachedMessagesAfterRequest =
            queryClient.getQueryData<ChatMessageType[]>(queryKey);

          return applyCurrentChatAccess(
            queryClient,
            reconcileChatMessageRefetch({
              cachedMessagesAfterRequest,
              cachedMessagesBeforeRequest,
              serverMessages,
            }),
          );
        },
        enabled: Boolean(guildId) && snapshotReady,
        gcTime: CHAT_QUERY_GC_TIME_MS,
        staleTime: 5 * 60 * 1000,
        structuralSharing: (previous, next) =>
          Array.isArray(previous) && Array.isArray(next)
            ? shareById(previous, next)
            : replaceEqualDeep(previous, next),
      };
    }),
  });

  const messageQueries = summarizeMessageQueries(results);
  const selectHistories = useShallow(combineData<ChatMessageType[]>);
  const histories = selectHistories(results);

  const characterNames = histories.map((history) =>
    getChatCharacterNames(history ?? EMPTY_MESSAGES),
  );

  const { members, messagesByGuildId, membersByGuildId } = useChatGuildLookups(
    guildIdsToLoad,
    histories,
  );

  const hasMentionCandidates = histories.map(
    (messages) =>
      messages?.some((message) => hasChatMentionToken(message.message)) ??
      false,
  );

  const currentMembers = useQueries({
    queries: guildIdsToLoad.map((guildId, index) => ({
      queryKey: getGetCurrentMemberQueryKey({ guildId }),
      queryFn: () => getCurrentMember({ guildId }),
      enabled: Boolean(guildId) && hasMentionCandidates[index],
      gcTime: CHAT_QUERY_GC_TIME_MS,
      staleTime: 5 * 60 * 1000,
    })),
    combine: combineData,
  });

  const roles = useQueries({
    queries: guildIdsToLoad.map((guildId, index) => ({
      queryKey: getGetGuildRolesQueryKey({ guildId }),
      queryFn: () => getGuildRoles({ guildId }),
      enabled: Boolean(guildId) && hasMentionCandidates[index],
      gcTime: CHAT_QUERY_GC_TIME_MS,
      staleTime: 5 * 60 * 1000,
    })),
    combine: combineData,
  });

  const hasMessagesResponse = histories.some(
    (messages) => messages !== undefined,
  );

  const failedGuildIds = guildIdsToLoad.filter(
    (_guildId, index) => messageQueries.failed[index],
  );

  const retryFailed = () => {
    for (const guildId of failedGuildIds) {
      void queryClient.refetchQueries({
        queryKey: getGetChatMessagesQueryKey({ guildId }),
        exact: true,
      });
    }
  };

  const resourceState: AsyncResourceState = {
    error: hasMessagesResponse ? null : messageQueries.firstError,
    initialLoading:
      guildIdsToLoad.length > 0 &&
      !hasMessagesResponse &&
      messageQueries.pending,
    refreshing: hasMessagesResponse && messageQueries.fetching,
    retry: retryFailed,
  };

  const mentionContextsByGuildId: Record<string, ChatMentionContext> = {};

  for (const [index, guildId] of guildIdsToLoad.entries()) {
    mentionContextsByGuildId[guildId] = getStableChatMentionContext(
      mentionContextCache,
      guildId,
      {
        currentCharacterNick,
        currentMember: currentMembers[index],
        members: members[index],
        characterNames: characterNames[index] ?? [],
        roles: roles[index],
      },
    );
  }

  if (mentionContextCache.size > guildIdsToLoad.length) {
    for (const guildId of mentionContextCache.keys())
      if (!Object.hasOwn(mentionContextsByGuildId, guildId))
        mentionContextCache.delete(guildId);
  }

  return {
    ...resourceState,
    failedGuildIds,
    hasMessagesResponse,
    membersByGuildId,
    mentionContextsByGuildId,
    messagesByGuildId,
  };
};
