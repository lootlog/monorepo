import { QueryClient } from "@tanstack/react-query";
import { expect, it } from "vitest";
import {
  getListEventMapVisitsQueryKey,
  getListEventMapsQueryKey,
} from "@lootlog/client/main";
import { reconcileEventPolicyQueries } from "./reconcile-event-policy-queries";

it("drops cached map visits but keeps the maps when only presence access is revoked", async () => {
  const queryClient = new QueryClient();
  const scope = { guildId: "guild-1", eventId: "event-1" };
  const visits = getListEventMapVisitsQueryKey(scope);
  const maps = getListEventMapsQueryKey(scope);
  queryClient.setQueryData(visits, []);
  queryClient.setQueryData(maps, { id: "event-1", heroNpcs: [] });

  await reconcileEventPolicyQueries(queryClient, [
    {
      organizationId: "guild-1",
      areas: ["presence"],
      restricted: true,
      expanded: false,
    },
  ]);

  expect(queryClient.getQueryData(visits)).toBeUndefined();
  expect(queryClient.getQueryData(maps)).toBeDefined();
});
