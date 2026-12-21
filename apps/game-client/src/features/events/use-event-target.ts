import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getListEventMapsQueryOptions,
  getListEventHeroTimersQueryOptions,
  useGetCurrentMember,
} from "@lootlog/client/main";
import {
  AccessRequirement,
  createAccessPolicy,
} from "@lootlog/domain/access-policy";
import { activeEventTarget } from "@lootlog/domain/event-hero-visibility";
import { getGuildPermissionsQueryOptions } from "@/hooks/api/guild-permissions-query";
import { useSession } from "@/hooks/auth/use-session";
import { useNow } from "@/hooks/ui/use-now";
import type { EventTargetRef } from "./event-selection";
import { mapsForTarget, refreshEvent } from "./use-event-updates";

export function useEventTarget(targetRef: EventTargetRef, shared: boolean) {
  const { guildId, heroId, eventId } = targetRef;
  const path = { guildId, eventId };
  const { data: session } = useSession();

  const permissions = useQuery(getGuildPermissionsQueryOptions(guildId));
  const access = createAccessPolicy({ capabilities: permissions.data ?? [] });

  const enabled =
    !permissions.isError && access.allowsAny(AccessRequirement.READ_EVENTS);

  const maps = useQuery({
    ...getListEventMapsQueryOptions(path, shared ? undefined : { heroId }),
    enabled,
    staleTime: 10000,
  });

  const timers = useQuery({
    ...getListEventHeroTimersQueryOptions(path),
    enabled,
    staleTime: 10000,
  });

  const target = maps.data?.heroNpcs.find((item) => item.id === heroId);
  const hero = target ? activeEventTarget(target) : undefined;

  const timer = timers.data?.find(
    (item) =>
      !item.reviewOnly &&
      (item.heroId
        ? item.heroId === heroId
        : (Boolean(hero?.npcId) && item.npcId === hero?.npcId) ||
          item.npc.name === hero?.npcName),
  );

  const reviews = timers.data?.find((row) => row.heroId === heroId)?.reviews;
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (act: () => Promise<void>) => act(),
    onSettled: async () => {
      await refreshEvent(queryClient, targetRef, false);
    },
  });

  const now = useNow(15000, enabled && !!hero);

  const member = useGetCurrentMember(
    { guildId },
    { query: { enabled: enabled && hasRelief(), staleTime: 60000 } },
  );

  function hasRelief() {
    return Boolean(
      hero && mapsForTarget(hero).some((map) => map.reliefRequests?.length),
    );
  }

  const pending =
    permissions.isPending || (enabled && (maps.isPending || timers.isPending));

  return {
    failed: permissions.isError || maps.isError || timers.isError,
    memberId: member.data?.id,
    session,
    permissions,
    access,
    enabled,
    hero,
    timer,
    reviews,
    queryClient,
    mutation,
    now,
    pending,
  };
}
