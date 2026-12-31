// @vitest-environment happy-dom
import { createGuild } from "@/lib/testing/guild";
import { act, cleanup, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  getGetGuildByIdQueryKey,
  getGetGuildMembersQueryKey,
} from "@lootlog/client/main";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { createTestGateway } from "@/lib/testing/gateway";
import { createOrganizationTestWrapper } from "@/lib/testing/router";
import { useMemberRefreshInvalidation } from "./use-member-refresh-invalidation";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("resolves the vanity route for refresh events and invalidates its member list only", async () => {
  const gateway = createTestGateway();
  const GatewayWrapper = gateway.wrapper;
  const RouterWrapper = await createOrganizationTestWrapper("/our-vanity");

  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });

  client.setQueryData(
    getGetGuildByIdQueryKey({ guildId: "our-vanity" }),
    createGuild({ id: "canonical-id", vanityUrl: "our-vanity" }),
  );

  const membersKey = getGetGuildMembersQueryKey(
    { guildId: "our-vanity" },
    { includeInactive: true },
  );

  const otherKey = getGetGuildMembersQueryKey(
    { guildId: "other-id" },
    { includeInactive: true },
  );

  client.setQueryData(membersKey, []);
  client.setQueryData(otherKey, []);

  const { unmount } = renderHook(useMemberRefreshInvalidation, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <RouterWrapper>
        <GatewayWrapper>
          <QueryClientProvider client={client}>{children}</QueryClientProvider>
        </GatewayWrapper>
      </RouterWrapper>
    ),
  });

  const emit = (guildId: string) =>
    act(() => {
      gateway.deliver({
        v: 1,
        type: "member-refresh.updated",
        data: {
          organizationId: guildId,
          payload: {
            guildId,
            jobId: 1,
            status: "COMPLETED",
            totalMembers: 2,
            processedMembers: 2,
            failedMembers: 1,
            completedAt: "2026-01-01T00:00:00.000Z",
            refreshedIds: ["refreshed"],
            failedIds: ["failed"],
          },
        },
      });
    });

  emit("other-id");
  expect(client.getQueryState(membersKey)?.isInvalidated).toBe(false);
  emit("canonical-id");
  expect(client.getQueryState(membersKey)?.isInvalidated).toBe(true);
  expect(client.getQueryState(otherKey)?.isInvalidated).toBe(false);
  unmount();
  client.clear();
});
