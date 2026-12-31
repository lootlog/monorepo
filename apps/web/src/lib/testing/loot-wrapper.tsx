import { createGuild } from "./guild";
import type { Capability } from "@lootlog/schema/permissions";
import { TEST_THEME_CONTEXT } from "@/lib/testing/theme-context";
import { sessionQueryOptions } from "@/hooks/auth/use-session-query";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { onTestFinished } from "vitest";
import type { PropsWithChildren } from "react";
import { ThemeContext } from "@/contexts/theme-context";
import { GuildWatchedItemsProvider } from "@/contexts/guild-watched-items-provider";
import {
  getGetGuildByIdQueryKey,
  getGetGuildPermissionsQueryKey,
  getGetUserTargetsQueryKey,
  getGetWatchedItemsQueryKey,
} from "@lootlog/client/main";
import { createOrganizationTestWrapper } from "./router";

export async function createLootTestWrapper({
  capabilities = [],
}: { capabilities?: Capability[] } = {}) {
  const RouterWrapper = await createOrganizationTestWrapper();

  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });

  client.setQueryData(getGetUserTargetsQueryKey(), []);
  client.setQueryData(getGetWatchedItemsQueryKey(), []);

  const guild = createGuild();

  client.setQueryData(getGetGuildByIdQueryKey({ guildId: "guild-1" }), guild);
  client.setQueryData(
    getGetGuildPermissionsQueryKey({ guildId: "guild-1" }),
    capabilities,
  );
  client.setQueryData(sessionQueryOptions.queryKey, {
    data: null,
    error: null,
  });
  onTestFinished(() => client.clear());

  return function LootTestWrapper({ children }: PropsWithChildren) {
    return (
      <RouterWrapper>
        <QueryClientProvider client={client}>
          <ThemeContext.Provider value={TEST_THEME_CONTEXT}>
            <GuildWatchedItemsProvider>{children}</GuildWatchedItemsProvider>
          </ThemeContext.Provider>
        </QueryClientProvider>
      </RouterWrapper>
    );
  };
}
