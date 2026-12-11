import { useQueries } from "@tanstack/react-query";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import type { Capability } from "@lootlog/schema/permissions";
import { getGuildPermissionsQueryOptions } from "@/hooks/api/guild-permissions-query";

export type GuildsAccess = {
  readonly allowed: ReadonlySet<string>;
  readonly pending: ReadonlySet<string>;
};

export const useGuildsAllowing = (
  guildIds: readonly string[],
  requirement: readonly Capability[],
): GuildsAccess => {
  const permissionQueries = useQueries({
    queries: guildIds.map((guildId) =>
      getGuildPermissionsQueryOptions(guildId, { refetchOnMount: false }),
    ),
  });

  const capabilitiesOf = (index: number) => permissionQueries[index]?.data;

  return {
    allowed: new Set(
      guildIds.filter((_guildId, index) => {
        const capabilities = capabilitiesOf(index);

        return (
          capabilities !== undefined &&
          createAccessPolicy({ capabilities }).allowsAny(requirement)
        );
      }),
    ),
    pending: new Set(
      guildIds.filter((_guildId, index) => capabilitiesOf(index) === undefined),
    ),
  };
};
