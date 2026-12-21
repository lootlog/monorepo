import {
  getEffectiveCapabilities,
  type AccessPolicy,
} from "@lootlog/domain/access-policy";
import type {
  guildTable,
  roleTable,
} from "#src/database/drizzle/organization.schema";
import type { makeActivityReport } from "#src/events/analytics/event-activity.service";
import type { EventAnalytics } from "#src/events/analytics/event-analytics.service";
import type { EventsCatalogRead } from "#src/events/catalog/events-catalog-read";
import type { EventCreation } from "#src/events/catalog/event-creation";
import type { EventDeletion } from "#src/events/catalog/event-deletion";
import type { EventPointRecalculation } from "#src/events/kills/event-point-recalculation";
import type { EventUpdate } from "#src/events/catalog/event-update";

type Guild = typeof guildTable.$inferSelect;

type Role = typeof roleTable.$inferSelect;

export const makeEventsCatalog = (analytics: EventAnalytics) => ({
  listLoots: analytics.listLoots,
  getAnalytics: (
    guildData: Guild,
    eventId: string,
    roles: Role[] = [],
    accessPolicy: AccessPolicy,
  ) => {
    const permissions = getEffectiveCapabilities(accessPolicy);

    return analytics.getAnalytics(guildData, eventId, permissions, roles);
  },
});

export type EventsCatalog = ReturnType<typeof makeEventsCatalog> &
  ReturnType<typeof makeActivityReport> &
  EventsCatalogRead & {
    readonly createEvent: EventCreation;
    readonly deleteEvent: EventDeletion;
    readonly recalculatePoints: EventPointRecalculation;
    readonly updateEvent: EventUpdate;
  };
