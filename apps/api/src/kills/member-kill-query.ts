import type { AccessPolicy } from "@lootlog/domain/access-policy";
import { Effect } from "effect";
import type { MemberKillsQuery } from "#src/contracts/kills/schemas";

import type { KillStatsPersistence } from "./kill-stats.repository.js";
import {
  type KillQueryRole,
  readableRoles,
  visibilityFilter,
} from "./kill-query-support.js";
import { resolveNpcKillPage } from "./npc-kill-page.js";

export const makeMemberKillQuery = (persistence: KillStatsPersistence) =>
  Effect.fn("kills.member-query")(function* (
    guildId: string,
    memberId: number,
    accessPolicy: AccessPolicy,
    roles: ReadonlyArray<KillQueryRole>,
    query: MemberKillsQuery,
  ) {
    const visibleRoles = readableRoles(roles);
    const visibility = visibilityFilter(accessPolicy, visibleRoles);

    const { limit, after, periodStart, npc, page } =
      yield* resolveNpcKillPage(query);

    const filter = {
      guildId,
      memberId,
      npc,
      ...visibility,
      periodStart,
    };

    const member = yield* persistence.findMember(guildId, memberId);

    if (!member) return null;

    const { npcs, total, totalParticipations, participationsByType } =
      yield* persistence.findMemberNpcPage(filter, limit, after);

    const { items, nextCursor } = page(npcs);

    return {
      member,
      overview: { totalParticipations, participationsByType },
      npcs: items,
      total,
      nextCursor,
    };
  });

export type MemberKillQuery = ReturnType<typeof makeMemberKillQuery>;
