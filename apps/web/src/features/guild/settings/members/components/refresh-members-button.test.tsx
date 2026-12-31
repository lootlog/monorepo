const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(fixedNow);
});

afterEach(() => {
  vi.useRealTimers();
});

// @vitest-environment happy-dom
import { createGuild } from "@/lib/testing/guild";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { configureApiClients } from "@lootlog/client/transport";
import { toast } from "@lootlog/ui/lib/toast";
import type { MemberRefreshJobUpdated } from "@lootlog/protocol/realtime/organization-events";
import {
  getGetGuildByIdQueryKey,
  getGetGuildMembersQueryKey,
  getGetLatestRefreshJobQueryKey,
  type MemberRefreshJobResponseDto,
  type MemberResponseDto,
} from "@lootlog/client/main";
import {
  createTestAccessPolicy,
  createTestGateway,
} from "@/lib/testing/gateway";
import { createOrganizationTestWrapper } from "@/lib/testing/router";
import { loadAuthenticatedTranslations } from "@/i18n/config";
import { useMemberRefreshInvalidation } from "../hooks/use-member-refresh-invalidation";
import { MemberSyncButton } from "./member-sync-button";
import { RefreshMembersButton } from "./refresh-members-button";

await loadAuthenticatedTranslations();

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const MemberRefreshInvalidation = () => {
  useMemberRefreshInvalidation();

  return null;
};

const latestJobKey = getGetLatestRefreshJobQueryKey({
  guildId: "guild-alias",
});

const job = (
  id: number,
  status: MemberRefreshJobResponseDto["status"],
  processedMembers: number,
): MemberRefreshJobResponseDto => ({
  id,
  guildId: "guild-1",
  status,
  totalMembers: 10,
  processedMembers,
  failedMembers: 0,
  createdAt: fixedNow.toISOString(),
  nextAvailableAt: new Date(fixedNow.getTime() + 60 * 60_000).toISOString(),
});

const progress = (
  jobId: number,
  status: MemberRefreshJobUpdated["status"],
  processedMembers: number,
) =>
  ({
    v: 1,
    type: "member-refresh.updated",
    data: {
      organizationId: "guild-1",
      payload: {
        guildId: "guild-1",
        jobId,
        status,
        totalMembers: 10,
        processedMembers,
        failedMembers: 0,
        completedAt: null,
      },
    },
  }) as const;

async function setup(routes: Record<string, () => Promise<Response>>) {
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: async (input) => {
          const { pathname } = new URL(
            input instanceof Request ? input.url : input.toString(),
          );

          return routes[pathname]?.() ?? new Response(null, { status: 404 });
        },
      },
    }),
  );

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  onTestFinished(() => client.clear());
  client.setQueryData(
    getGetGuildByIdQueryKey({ guildId: "guild-alias" }),
    createGuild({ vanityUrl: "guild-alias" }),
  );

  const gateway = createTestGateway();
  const Router = await createOrganizationTestWrapper("/guild-alias");

  const renderButton = (button = <RefreshMembersButton />) =>
    render(
      <Router>
        <gateway.wrapper>
          <QueryClientProvider client={client}>
            <MemberRefreshInvalidation />
            {button}
          </QueryClientProvider>
        </gateway.wrapper>
      </Router>,
    );

  return { client, gateway, renderButton };
}

it.each([
  { result: "queued", flags: { refreshQueued: true, isStale: true } },
  { result: "cached", flags: { isStale: true } },
  { result: "confirmed", flags: { lastDiscordSyncAt: fixedNow.toISOString() } },
])(
  "only confirms a completed manual refresh of an active member ($result)",
  async ({ result, flags }) => {
    const member: MemberResponseDto = {
      id: 1,
      guildId: "guild-1",
      userId: "discord-1",
      globalUserId: "user-1",
      name: "Alice",
      active: true,
      type: "USER",
      roles: [],
      lastDiscordStatus: "SUCCESS",
      lastDiscordSyncAt: "2026-12-01T10:00:00.000Z",
      updatedAt: "2026-12-01T10:00:00.000Z",
    };

    const success = vi.spyOn(toast, "success").mockReturnValue("success");
    const warning = vi.spyOn(toast, "warning").mockReturnValue("warning");

    const { client, renderButton } = await setup({
      "/guilds/guild-alias/members/discord-1/refresh": async () =>
        Response.json({ ...member, ...flags }),
    });

    const key = getGetGuildMembersQueryKey({ guildId: "guild-alias" });
    client.setQueryData(key, [member]);
    renderButton(<MemberSyncButton member={member} />);

    fireEvent.click(screen.getByRole("button"));
    await waitFor(() =>
      expect(client.getQueryData(key)).toMatchObject([flags]),
    );
    expect(success).toHaveBeenCalledTimes(result === "confirmed" ? 1 : 0);
    expect(warning).toHaveBeenCalledTimes(result === "confirmed" ? 0 : 1);
  },
);

it("replaces progress missed during a disconnect with the job state after rejoin", async () => {
  const { client, gateway, renderButton } = await setup({
    [latestJobKey[0]]: async () => Response.json(job(7, "COMPLETED", 10)),
  });

  client.setQueryData(latestJobKey, job(7, "PROCESSING", 1));

  const membersKey = getGetGuildMembersQueryKey({
    guildId: "guild-alias",
  });

  client.setQueryData(membersKey, []);
  renderButton();

  await act(async () => gateway.deliver(progress(7, "PROCESSING", 4)));
  expect(screen.getByRole("progressbar")).toBeTruthy();

  act(() =>
    gateway.deliver({
      v: 1,
      type: "session.joined",
      data: {
        connectionId: "connection-2",
        organizationIds: ["guild-1"],
        subscriptionScopes: [],
        accessPolicy: createTestAccessPolicy(["guild-1"]),
      },
    }),
  );

  await waitFor(() => expect(screen.queryByRole("progressbar")).toBeNull());
  expect(client.getQueryState(membersKey)?.isInvalidated).toBe(true);
});

it("keeps a completion that arrives before the start response across remounts", async () => {
  const resolveStart = vi.fn<(response: Response) => void>();

  const { client, gateway, renderButton } = await setup({
    [latestJobKey[0]]: async () => Response.json(job(8, "COMPLETED", 10)),
    "/guilds/guild-alias/members/refresh-all": () =>
      new Promise((resolve) => resolveStart.mockImplementation(resolve)),
  });

  client.setQueryData(latestJobKey, {
    ...job(7, "COMPLETED", 10),
    nextAvailableAt: new Date(0).toISOString(),
  });

  const view = renderButton();
  fireEvent.click(screen.getByRole("button"));

  await act(async () => gateway.deliver(progress(8, "COMPLETED", 10)));
  await waitFor(() =>
    expect(client.getQueryData(latestJobKey)).toMatchObject({ id: 8 }),
  );
  await act(async () => resolveStart(Response.json(job(8, "PENDING", 0))));

  view.unmount();
  renderButton();
  expect(client.getQueryData(latestJobKey)).toMatchObject({
    status: "COMPLETED",
  });
  expect(screen.queryByRole("progressbar")).toBeNull();
});
