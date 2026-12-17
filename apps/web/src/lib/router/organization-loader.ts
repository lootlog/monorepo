import { Capability } from "@lootlog/schema/permissions";
import {
  createAccessPolicy,
  type AccessPolicy,
} from "@lootlog/domain/access-policy";
import type { QueryClient } from "@tanstack/react-query";
import {
  getGetGuildByIdQueryOptions,
  getGetGuildPermissionsQueryOptions,
  getGetWorldsByGuildIdQueryOptions,
  getListEventHeroTimersQueryOptions,
  getListEventsQueryOptions,
  getListPinnedEventsQueryOptions,
  getGetCurrentMemberQueryOptions,
} from "@lootlog/client/main";
import {
  rethrowNotFoundOrError,
  throwForbiddenRouteError,
  withRouteLoaderCancellation,
} from "@/lib/router/route-errors";
import {
  ensureRouteQueryData,
  fetchRouteQueryData,
  settleRoutePrefetches,
} from "@/lib/router/route-prefetch";
import { canViewEvents } from "@/navigation/app-navigation";

export const ORGANIZATION_OPEN_PENDING_MS = 400;

export const loadOrganization = async (
  queryClient: QueryClient,
  guildId: string,
  { startup = false }: { startup?: boolean } = {},
) => {
  const query = startup
    ? { retry: false as const, networkMode: "always" as const }
    : {};

  const loadQuery = startup ? fetchRouteQueryData : ensureRouteQueryData;

  const [guild, guildMember, permissions] = await Promise.all([
    loadQuery(queryClient, getGetGuildByIdQueryOptions({ guildId }, { query })),
    loadQuery(
      queryClient,
      getGetCurrentMemberQueryOptions(
        { guildId },
        { query: { staleTime: 30_000, ...query } },
      ),
    ),
    loadQuery(
      queryClient,
      getGetGuildPermissionsQueryOptions(
        { guildId },
        { query: { staleTime: 30_000, ...query } },
      ),
    ),
  ]);

  const accessPolicy = createAccessPolicy({ capabilities: permissions });

  if (!accessPolicy.allows(Capability.OWNER) && !guildMember?.active) {
    throwForbiddenRouteError();
  }

  return { guild, guildMember, accessPolicy };
};

const loadOrganizationShell = (
  queryClient: QueryClient,
  guildId: string,
  accessPolicy: AccessPolicy,
) => {
  const prefetches: Promise<unknown>[] = [
    ensureRouteQueryData(
      queryClient,
      getGetWorldsByGuildIdQueryOptions({ guildId }),
    ),
  ];

  if (canViewEvents(accessPolicy)) {
    prefetches.push(
      ensureRouteQueryData(
        queryClient,
        getListEventsQueryOptions({ guildId }, { activeOnly: true }),
      ),
      ensureRouteQueryData(
        queryClient,
        getListPinnedEventsQueryOptions({ guildId }),
      ).then((pinnedEvents) => {
        const featuredEvent = pinnedEvents[0]?.event;

        if (!featuredEvent?.world) return;

        return ensureRouteQueryData(
          queryClient,
          getListEventHeroTimersQueryOptions(
            { guildId, eventId: featuredEvent.id },
            { world: featuredEvent.world },
          ),
        );
      }),
    );
  }

  return settleRoutePrefetches(prefetches);
};

export const loadOrganizationRoute = ({
  abortController,
  context,
  params,
}: {
  abortController: AbortController;
  context: { queryClient: QueryClient };
  params: { guildId: string };
}) =>
  withRouteLoaderCancellation(abortController, async () => {
    try {
      const organization = await loadOrganization(
        context.queryClient,
        params.guildId,
      );

      await loadOrganizationShell(
        context.queryClient,
        params.guildId,
        organization.accessPolicy,
      );

      return organization;
    } catch (error) {
      rethrowNotFoundOrError(error);
    }
  });
