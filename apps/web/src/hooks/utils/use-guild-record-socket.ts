import { useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { AccessPolicyChange } from "@lootlog/protocol/realtime/access-policy";
import { Option, Schema } from "effect";
import type {
  GatewayAccessUpdate,
  GatewayClient,
  GatewayJoin,
} from "@/lib/gateway-client";

const decodeOrganizationId = Schema.decodeUnknownOption(
  Schema.Struct({ guildId: Schema.NonEmptyString }),
);

type GuildRecordFeed<Record> = {
  readsPresence?: boolean;
  subscribe: (
    socket: GatewayClient,
    listener: (record: Record) => void,
  ) => () => void;
  isReadable: (record: Record) => boolean;
  queries: (organizationIds?: readonly string[]) => {
    predicate: (query: { queryKey: readonly unknown[] }) => boolean;
  };
  write: (
    queryClient: QueryClient,
    organizationIds: readonly string[],
    record: Record,
  ) => void;
};

type Options<Record> = {
  socket: GatewayClient;
  guilds: readonly { id: string; vanityUrl?: string | null }[] | undefined;
  feed: GuildRecordFeed<Record>;
};

export const useGuildRecordSocket = <Record extends { guildId: string }>({
  socket,
  guilds,
  feed,
}: Options<Record>) => {
  const queryClient = useQueryClient();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- gateway socket listeners that write Organization records into the query cache
  useEffect(() => {
    const organizationIds = (guildId: string) => {
      const guild = guilds?.find((entry) => entry.id === guildId);

      return guild?.vanityUrl ? [guildId, guild.vanityUrl] : [guildId];
    };

    const refetch = (ids?: readonly string[]) => {
      const queries = feed.queries(ids);

      void queryClient.cancelQueries(queries);
      void queryClient.invalidateQueries(queries);
    };

    const clearRestricted = (ids?: readonly string[]) => {
      const queries = feed.queries(ids);

      queryClient.removeQueries({ ...queries, type: "inactive" });
      void queryClient.resetQueries(queries);
    };

    const onUpdated = (record: Record) => {
      if (feed.isReadable(record)) {
        feed.write(queryClient, organizationIds(record.guildId), record);

        return;
      }

      const guild = decodeOrganizationId(record);

      refetch(
        Option.isSome(guild) ? organizationIds(guild.value.guildId) : undefined,
      );
    };

    const touchesHeroes = ({ areas }: AccessPolicyChange) =>
      areas.includes("timers") ||
      areas.includes("organization") ||
      (feed.readsPresence && areas.includes("presence"));

    const onPolicyChanges = (changes?: readonly AccessPolicyChange[]) => {
      if (!changes) {
        clearRestricted();

        return;
      }

      const restricted = changes.filter(
        (change) => change.restricted && touchesHeroes(change),
      );

      if (restricted.length > 0) {
        const allAliasesKnown = restricted.every((change) =>
          guilds?.some((guild) => guild.id === change.organizationId),
        );

        clearRestricted(
          allAliasesKnown
            ? restricted.flatMap((change) =>
                organizationIds(change.organizationId),
              )
            : undefined,
        );
      }

      if (changes.some((change) => change.expanded && touchesHeroes(change)))
        refetch();
    };

    const onPermissions = (payload: GatewayAccessUpdate) =>
      onPolicyChanges(payload.accessPolicyChanges);

    const onJoin = (payload: GatewayJoin) => {
      onPolicyChanges(payload.accessPolicyChanges);

      if (payload.recover) refetch();
    };

    const unsubscribe = feed.subscribe(socket, onUpdated);
    socket.on("join", onJoin);
    socket.on("access.updated", onPermissions);

    return () => {
      unsubscribe();
      socket.off("join", onJoin);
      socket.off("access.updated", onPermissions);
    };
  }, [feed, guilds, queryClient, socket]);
};
