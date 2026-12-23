import type { EventAccess } from "#src/events/event-access";
import type { EventRespawn } from "#src/events/respawn/event-respawn.service";
import type { EventPresenceStats } from "#src/events/monitoring/event-presence-stats";
import type { EventMapVisits } from "#src/events/monitoring/event-map-visits";
import type { EventGapReads } from "#src/events/monitoring/event-gap-reads";
import type { EventRespawnCommands } from "#src/events/respawn/event-respawn-commands";

export const makeEventsMonitoring = (
  presenceStats: EventPresenceStats,
  respawn: EventRespawn,
  { forHero, forMap }: EventAccess,
  gapReads: EventGapReads,
  respawnCommands: EventRespawnCommands,
  mapVisits: EventMapVisits,
) => ({
  listMapVisits: mapVisits.list,
  getHeroCoverageGaps: forHero(
    gapReads.getHeroCoverageGaps,
    "EventsMonitoring.getHeroCoverageGaps",
  ),
  getMapCoverageGaps: forMap(gapReads.getMapCoverageGaps),
  getActiveGapForMap: forMap(gapReads.getActiveGapForMap),
  getActiveGapsForHero: forHero(
    gapReads.getActiveGapsForHero,
    "EventsMonitoring.getActiveGapsForHero",
  ),
  getHeroPresenceStats: forHero(
    (guild, eventId, heroId) => presenceStats.get(guild.id, eventId, heroId),
    "EventsMonitoring.getHeroPresenceStats",
  ),
  getHeroRespawnConfig: forHero(
    (guild, eventId, heroId) =>
      respawn.getHeroRespawnConfig(guild.id, eventId, heroId),
    "EventsMonitoring.getHeroRespawnConfig",
  ),
  resetRespawnWindow: forHero(respawnCommands.reset),
  closeRespawnWindow: forHero(respawnCommands.close),
  openRespawnWindow: respawnCommands.open,
});

export type EventsMonitoring = ReturnType<typeof makeEventsMonitoring>;
