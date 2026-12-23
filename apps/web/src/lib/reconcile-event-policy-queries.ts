import type { QueryClient } from "@tanstack/react-query";
import type { AccessPolicyChange } from "@lootlog/protocol/realtime/access-policy";
import { getQueryKeyPath } from "@/lib/query-key-path";

export function reconcileEventPolicyQueries(
  queryClient: QueryClient,
  changes?: readonly AccessPolicyChange[],
) {
  const filters = {
    predicate: (query: { queryKey: readonly unknown[] }) => {
      const path = getQueryKeyPath(query.queryKey);

      return (
        path !== undefined &&
        /^\/guilds\/[^/]+\/(?:events(?:\/|$)|permissions$|loots(?:\/|$))/.test(
          path,
        )
      );
    },
  };

  const restricted =
    !changes ||
    changes.some(
      (change) =>
        change.restricted &&
        change.areas.some((area) =>
          ["events", "organization", "loots"].includes(area),
        ),
    );

  if (!restricted) {
    const presenceRestricted = changes.some(
      (change) => change.restricted && change.areas.includes("presence"),
    );

    if (presenceRestricted)
      void queryClient.resetQueries({
        predicate: ({ queryKey }) =>
          /^\/guilds\/[^/]+\/events\/[^/]+\/map-visits$/.test(
            getQueryKeyPath(queryKey) ?? "",
          ),
      });

    return queryClient.invalidateQueries(filters);
  }

  void queryClient.cancelQueries(filters);
  queryClient.removeQueries({ ...filters, type: "inactive" });

  return queryClient.resetQueries({ ...filters, type: "active" });
}
