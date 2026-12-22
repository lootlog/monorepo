import { PageSize, PageCursor } from "@lootlog/schema/http-scalars";
import { LootListResponse } from "#src/contracts/loots/schemas";
import {
  ActivityQuery,
  WindowHistoryQuery,
  EventActivityReport,
  EventWindowHistory,
} from "#src/events/analytics/event-activity.schema";

import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
import {
  apiGroup,
  httpErrors,
  BearerSecurityMiddleware,
} from "#src/contracts/api-shared";
import {
  AcknowledgeExpiredParticipationConfirmationsResponse,
  EventPath,
  RankingPeriodQuery,
  AcknowledgeExpiredParticipationConfirmationsRequest,
  ConfirmParticipationForKillResponse,
  EventKillPath,
  RecalculationQuery,
  RecalculationResponse,
  CorrectEventAttendance,
  EventMutationResponse,
  EventOrganizationPath,
  CreateEventRequest,
  CreateEventHeroRequest,
  EventMapResponse,
  UpdateEventSpotsRequest,
  EventLocationsResponse,
  EventHeroPath,
  CreateEventMapRequest,
  EventHeroMapPath,
  AssignEventMapLocationRequest,
  EventMapPath,
  AssignEventMemberRequest,
  CreateEventLocationRequest,
  EventLocationPath,
  ReorderEventLocationsRequest,
  UnassignEventMemberQuery,
  UpdateEventHeroRequest,
  UpdateEventLocationRequest,
  CloseRespawnWindowRequest,
  ActiveCoverageGapResponse,
  CoverageGapsResponse,
  HeroCoverageGapsResponse,
  HeroPresenceStatsResponse,
  HeroRespawnConfigResponse,
  EventKillTimelineResponse,
  EventHeroKillPath,
  OpenRespawnWindowRequest,
  EventHeroStatsListResponse,
  EventKillDetailResponse,
  EventKillPointPath,
  UpdateKillPointRequest,
  EventTimersResponse,
  EventMapsResponse,
  EventMapVisitsResponse,
  EventRankingResponse,
  EventListResponse,
  EventListQuery,
  PendingParticipationConfirmationsResponse,
  PinnedEventsResponse,
  PinnedEventResponse,
  EventOverviewResponse,
  EventAnalyticsResponse,
  UpdateEventRequest,
  EventRankingPath,
  UpdateRankingPointsRequest,
} from "./schemas.js";
import { SuccessResponse } from "#src/contracts/shared";
import { Schema } from "effect";
import {
  KillHistoryQuery,
  KillHistoryResponse,
} from "#src/events/history/event-kill-history.schema";

export class EventsGroup extends apiGroup("events")
  .add(
    HttpApiEndpoint.get("listEvents", "/guilds/:guildId/events", {
      params: EventOrganizationPath,
      query: EventListQuery,
      success: EventListResponse,
    }).annotate(OpenApi.Summary, "List guild events"),
    HttpApiEndpoint.post("createEvent", "/guilds/:guildId/events", {
      params: EventOrganizationPath,
      payload: CreateEventRequest,
      success: EventMutationResponse.pipe(HttpApiSchema.status(201)),
      error: httpErrors(403, 400),
    }).annotate(OpenApi.Summary, "Create event"),
    HttpApiEndpoint.get("showEvent", "/guilds/:guildId/events/:eventId", {
      params: EventPath,
      success: EventOverviewResponse,
      error: httpErrors(404),
    }).annotate(OpenApi.Summary, "Get event details"),
    HttpApiEndpoint.delete("deleteEvent", "/guilds/:guildId/events/:eventId", {
      params: EventPath,
      success: SuccessResponse,
      error: httpErrors(404),
    }).annotate(OpenApi.Summary, "Delete event"),
    HttpApiEndpoint.patch("updateEvent", "/guilds/:guildId/events/:eventId", {
      params: EventPath,
      payload: UpdateEventRequest,
      success: EventMutationResponse,
      error: httpErrors(404, 400),
    })
      .annotate(OpenApi.Summary, "Update event")
      .annotate(
        OpenApi.Description,
        "heroNpcs lists every hero and map the event should have: heroes are matched by npcName and maps by mapId, so retained ones keep their kills and tracking history. It can add heroes and maps and rename maps; a list that omits an existing hero or map is rejected. Remove them with the hero and map delete operations.",
      ),
    HttpApiEndpoint.get(
      "listEventAudit",
      "/guilds/:guildId/events/:eventId/audit",
      {
        params: EventPath,
        success: Schema.Array(
          Schema.Struct({
            id: Schema.Int,
            action: Schema.String,
            at: Schema.String,
            actor: Schema.NullOr(Schema.String),
            heroName: Schema.NullOr(Schema.String),
          }).annotate({ identifier: "EventAuditEntry" }),
        ),
        error: httpErrors(404),
      },
    ).annotate(
      OpenApi.Summary,
      "List the latest 100 administrative actions for an event visible in full",
    ),
    HttpApiEndpoint.get(
      "getEventActivityReport",
      "/guilds/:guildId/events/:eventId/statistics/activity",
      {
        params: EventPath,
        query: ActivityQuery,
        success: EventActivityReport,
        error: httpErrors(404, 400),
      },
    ).annotate(
      OpenApi.Summary,
      "Get member contributions, handoffs, window outcomes and hourly map coverage for visible targets",
    ),
    HttpApiEndpoint.get(
      "listEventWindowHistory",
      "/guilds/:guildId/events/:eventId/windows/history",
      {
        params: EventPath,
        query: WindowHistoryQuery,
        success: EventWindowHistory,
        error: httpErrors(404, 400),
      },
    ).annotate(
      OpenApi.Summary,
      "List cancelled windows and windows awaiting review",
    ),
    HttpApiEndpoint.get(
      "listEventLoots",
      "/guilds/:guildId/events/:eventId/loots",
      {
        params: EventPath,
        query: Schema.Struct({
          limit: Schema.optionalKey(PageSize),
          cursor: Schema.optionalKey(PageCursor),
          killId: Schema.optionalKey(
            Schema.NonEmptyString.check(Schema.isMaxLength(128)),
          ),
          heroId: Schema.optionalKey(
            Schema.NonEmptyString.check(Schema.isMaxLength(128)),
          ),
        }),
        success: LootListResponse,
        error: httpErrors(400, 404),
      },
    ).annotate(
      OpenApi.Summary,
      "List visible loot in the event world and date range",
    ),
    HttpApiEndpoint.get(
      "showEventAnalytics",
      "/guilds/:guildId/events/:eventId/statistics",
      {
        params: EventPath,
        success: EventAnalyticsResponse,
        error: httpErrors(404),
      },
    )
      .annotate(OpenApi.Summary, "Get event analytics summary")
      .annotate(
        OpenApi.Description,
        "Get cached event analytics summary with loot, coverage and member highlights",
      ),
    HttpApiEndpoint.get(
      "listEventMaps",
      "/guilds/:guildId/events/:eventId/maps",
      {
        params: EventPath,
        query: Schema.Struct({
          heroId: Schema.optionalKey(
            Schema.NonEmptyString.check(Schema.isMaxLength(128)),
          ),
        }),
        success: EventMapsResponse,
        error: httpErrors(404),
      },
    )
      .annotate(OpenApi.Summary, "Get event maps")
      .annotate(
        OpenApi.Description,
        "Map assignments grouped by target. Supply heroId to fetch one visible target.",
      ),
    HttpApiEndpoint.get(
      "listEventMapVisits",
      "/guilds/:guildId/events/:eventId/map-visits",
      {
        params: EventPath,
        success: EventMapVisitsResponse,
        error: httpErrors(403, 404),
      },
    )
      .annotate(OpenApi.Summary, "Get latest event map visits")
      .annotate(
        OpenApi.Description,
        "The most recent active visit to each visible event map from the last day. Requires `LOOTLOG_ONLINE_PLAYERS_READ` and `LOOTLOG_PRESENCE_LOCATION_READ`.",
      ),
    HttpApiEndpoint.post(
      "recalculateEventPoints",
      "/guilds/:guildId/events/:eventId/recalculate-points",
      {
        params: EventPath,
        query: RecalculationQuery,
        success: RecalculationResponse,
        error: httpErrors(404, 409, 400),
      },
    )
      .annotate(OpenApi.Summary, "Recalculate event points")
      .annotate(
        OpenApi.Description,
        "Preview changed scores or apply current scoring rules to a target, a half-open date interval, or the whole event. Confirm a preview using its ID and the same filters.",
      ),
    HttpApiEndpoint.post(
      "correctEventAttendance",
      "/guilds/:guildId/events/:eventId/kills/:killId/attendance",
      {
        params: EventKillPath,
        payload: CorrectEventAttendance,
        success: HttpApiSchema.Empty(200),
        error: httpErrors(404, 409, 400),
      },
    ).annotate(
      OpenApi.Summary,
      "Correct a Member's credited interval and recalculate this settlement",
    ),
    HttpApiEndpoint.post(
      "assignEventMember",
      "/guilds/:guildId/events/:eventId/maps/:mapId/assign",
      {
        params: EventMapPath,
        payload: AssignEventMemberRequest,
        success: HttpApiSchema.Empty(200),
        error: httpErrors(404),
      },
    ).annotate(OpenApi.Summary, "Assign member to map"),
    HttpApiEndpoint.delete(
      "unassignEventMember",
      "/guilds/:guildId/events/:eventId/maps/:mapId/assign",
      {
        params: EventMapPath,
        query: UnassignEventMemberQuery,
        success: HttpApiSchema.Empty(200),
        error: httpErrors(404),
      },
    )
      .annotate(OpenApi.Summary, "Unassign member from map")
      .annotate(
        OpenApi.Description,
        "Removes the member given by `memberId`, or every assigned member when it is omitted.",
      ),
    HttpApiEndpoint.post(
      "clearEventHeroAssignments",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/clear-assignments",
      {
        params: EventHeroPath,
        success: HttpApiSchema.Empty(200),
        error: httpErrors(400, 403, 404, 409),
      },
    ).annotate(OpenApi.Summary, "Clear all assignments for a target"),
    HttpApiEndpoint.post(
      "resetRespawnWindow",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/reset-respawn-window",
      {
        params: EventHeroPath,
        payload: Schema.Struct({
          reason: Schema.NonEmptyString,
          windowId: Schema.optionalKey(Schema.NonEmptyString),
        }),
        success: HttpApiSchema.Empty(200),
        error: httpErrors(400, 403, 404, 409),
      },
    ).annotate(OpenApi.Summary, "Cancel an event window without credit"),
    HttpApiEndpoint.post(
      "requestEventRelief",
      "/guilds/:guildId/events/:eventId/maps/:mapId/relief",
      {
        params: EventMapPath,
        payload: Schema.Struct({ toMemberId: Schema.optionalKey(Schema.Int) }),
        success: HttpApiSchema.Empty(200),
        error: httpErrors(400, 403, 404, 409),
      },
    ).annotate(OpenApi.Summary, "Request a replacement"),
    HttpApiEndpoint.post(
      "acceptEventRelief",
      "/guilds/:guildId/events/:eventId/maps/:mapId/relief/accept",
      {
        params: EventMapPath,
        payload: Schema.Struct({ requestId: Schema.NonEmptyString }),
        success: HttpApiSchema.Empty(200),
        error: httpErrors(400, 403, 404, 409),
      },
    ).annotate(OpenApi.Summary, "Take over an assignment"),
    HttpApiEndpoint.post(
      "cancelEventRelief",
      "/guilds/:guildId/events/:eventId/maps/:mapId/relief/cancel",
      {
        params: EventMapPath,
        payload: Schema.Struct({ requestId: Schema.NonEmptyString }),
        success: HttpApiSchema.Empty(200),
        error: httpErrors(400, 403, 404, 409),
      },
    ).annotate(OpenApi.Summary, "Withdraw or decline a replacement request"),
    HttpApiEndpoint.post(
      "selfAssignEventMember",
      "/guilds/:guildId/events/:eventId/maps/:mapId/self-assign",
      {
        params: EventMapPath,
        success: HttpApiSchema.Empty(200),
        error: httpErrors(404),
      },
    ).annotate(OpenApi.Summary, "Self-assign to map"),
    HttpApiEndpoint.delete(
      "selfUnassignEventMember",
      "/guilds/:guildId/events/:eventId/maps/:mapId/self-assign",
      {
        params: EventMapPath,
        success: HttpApiSchema.Empty(200),
        error: httpErrors(404),
      },
    ).annotate(OpenApi.Summary, "Self-unassign from map"),
    HttpApiEndpoint.post(
      "addEventHero",
      "/guilds/:guildId/events/:eventId/heroes",
      {
        params: EventPath,
        payload: CreateEventHeroRequest,
        success: HttpApiSchema.Empty(201),
        error: httpErrors(404, 409),
      },
    )
      .annotate(OpenApi.Summary, "Add hero to event")
      .annotate(
        OpenApi.Description,
        "Rejected with 409 when another hero or ranking entries in the event already use the name.",
      ),
    HttpApiEndpoint.delete(
      "deleteEventHero",
      "/guilds/:guildId/events/:eventId/heroes/:heroId",
      {
        params: EventHeroPath,
        success: HttpApiSchema.Empty(200),
      },
    )
      .annotate(OpenApi.Summary, "Delete hero")
      .annotate(
        OpenApi.Description,
        "Remove a hero from the event together with its maps, kills, kill points, tracking history and ranking entries",
      ),
    HttpApiEndpoint.patch(
      "updateEventHero",
      "/guilds/:guildId/events/:eventId/heroes/:heroId",
      {
        params: EventHeroPath,
        payload: UpdateEventHeroRequest,
        success: HttpApiSchema.Empty(200),
        error: httpErrors(404, 409),
      },
    )
      .annotate(OpenApi.Summary, "Update hero")
      .annotate(
        OpenApi.Description,
        "Renaming moves rankings and rejects name collisions with 409. By default scoring changes start next window. Set applyScoringToWindowId to apply the new rules, multiplier and fixed first credit to the identified open window, retaining its original eligibility, guard mode and rollover. An outdated window returns 409.",
      ),
    HttpApiEndpoint.post(
      "addEventMap",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/maps",
      {
        params: EventHeroPath,
        payload: CreateEventMapRequest,
        success: EventMapResponse.pipe(HttpApiSchema.status(201)),
      },
    ).annotate(OpenApi.Summary, "Add map to hero"),
    HttpApiEndpoint.delete(
      "deleteEventMap",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/maps/:mapId",
      {
        params: EventHeroMapPath,
        success: HttpApiSchema.Empty(200),
      },
    ).annotate(OpenApi.Summary, "Delete map"),
    HttpApiEndpoint.put(
      "updateEventSpots",
      "/guilds/:guildId/events/:eventId/maps/:mapId/spots",
      {
        params: EventMapPath,
        payload: UpdateEventSpotsRequest,
        success: HttpApiSchema.Empty(200),
        error: httpErrors(409),
      },
    ).annotate(
      OpenApi.Summary,
      "Replace or clear a target map's private checkpoints",
    ),
    HttpApiEndpoint.get(
      "getEventLocations",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/locations",
      {
        params: EventHeroPath,
        success: EventLocationsResponse,
      },
    )
      .annotate(OpenApi.Summary, "Get hero locations")
      .annotate(OpenApi.Description, "Each location includes its maps."),
    HttpApiEndpoint.post(
      "createEventLocation",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/locations",
      {
        params: EventHeroPath,
        payload: CreateEventLocationRequest,
        success: HttpApiSchema.Empty(201),
        error: httpErrors(400),
      },
    )
      .annotate(OpenApi.Summary, "Create location")
      .annotate(OpenApi.Description, "Locations group a hero's maps."),
    HttpApiEndpoint.delete(
      "deleteEventLocation",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/locations/:locationId",
      {
        params: EventLocationPath,
        success: HttpApiSchema.Empty(200),
        error: httpErrors(404),
      },
    )
      .annotate(OpenApi.Summary, "Delete location")
      .annotate(OpenApi.Description, "Its maps become ungrouped."),
    HttpApiEndpoint.patch(
      "updateEventLocation",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/locations/:locationId",
      {
        params: EventLocationPath,
        payload: UpdateEventLocationRequest,
        success: HttpApiSchema.Empty(200),
        error: httpErrors(404),
      },
    ).annotate(OpenApi.Summary, "Rename location"),
    HttpApiEndpoint.post(
      "reorderEventLocations",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/locations/reorder",
      {
        params: EventHeroPath,
        payload: ReorderEventLocationsRequest,
        success: HttpApiSchema.Empty(200),
      },
    ).annotate(OpenApi.Summary, "Reorder locations"),
    HttpApiEndpoint.patch(
      "assignMapToEventLocation",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/maps/:mapId/location",
      {
        params: EventHeroMapPath,
        payload: AssignEventMapLocationRequest,
        success: HttpApiSchema.Empty(200),
        error: httpErrors(404),
      },
    )
      .annotate(OpenApi.Summary, "Assign map to location")
      .annotate(
        OpenApi.Description,
        "A null location removes the map from its location.",
      ),
    HttpApiEndpoint.get(
      "listPendingParticipationConfirmations",
      "/guilds/:guildId/events/:eventId/participation-confirmations/pending",
      {
        params: EventPath,
        success: PendingParticipationConfirmationsResponse,
      },
    )
      .annotate(OpenApi.Summary, "Get participation confirmations")
      .annotate(
        OpenApi.Description,
        "Pending and expired confirmations of the authenticated member.",
      ),
    HttpApiEndpoint.post(
      "acknowledgeExpiredParticipationConfirmations",
      "/guilds/:guildId/events/:eventId/participation-confirmations/expired/acknowledge",
      {
        params: EventPath,
        payload: AcknowledgeExpiredParticipationConfirmationsRequest,
        success: AcknowledgeExpiredParticipationConfirmationsResponse.pipe(
          HttpApiSchema.status(201),
        ),
      },
    ).annotate(
      OpenApi.Summary,
      "Acknowledge expired participation confirmations",
    ),
    HttpApiEndpoint.post(
      "confirmParticipationForKill",
      "/guilds/:guildId/events/:eventId/kills/:killId/confirm-participation",
      {
        params: EventKillPath,
        success: ConfirmParticipationForKillResponse,
      },
    )
      .annotate(OpenApi.Summary, "Confirm participation in kill tracking")
      .annotate(
        OpenApi.Description,
        "Only within the configured confirmation window.",
      ),
    HttpApiEndpoint.get(
      "listEventRanking",
      "/guilds/:guildId/events/:eventId/ranking",
      {
        params: EventPath,
        query: RankingPeriodQuery,
        success: EventRankingResponse,
        error: httpErrors(404),
      },
    ).annotate(OpenApi.Summary, "Get event ranking"),
    HttpApiEndpoint.patch(
      "updateRankingPoints",
      "/guilds/:guildId/events/:eventId/ranking/:rankingId",
      {
        params: EventRankingPath,
        payload: UpdateRankingPointsRequest,
        success: HttpApiSchema.Empty(200),
        error: httpErrors(404),
      },
    )
      .annotate(OpenApi.Summary, "Update ranking points")
      .annotate(
        OpenApi.Description,
        "Apply a signed manual points delta to a ranking entry (OWNER/ADMIN only)",
      ),
    HttpApiEndpoint.get(
      "listEventHeroTimers",
      "/guilds/:guildId/events/:eventId/timers",
      {
        params: EventPath,

        success: EventTimersResponse,
        error: httpErrors(404),
      },
    ).annotate(OpenApi.Summary, "Get event hero timers"),
    HttpApiEndpoint.get(
      "getEventHeroStats",
      "/guilds/:guildId/events/:eventId/hero-stats",
      {
        params: EventPath,
        success: EventHeroStatsListResponse,
        error: httpErrors(404),
      },
    ).annotate(OpenApi.Summary, "Get event hero stats"),
    HttpApiEndpoint.get(
      "listEventKillHistory",
      "/guilds/:guildId/events/:eventId/kill-history",
      {
        params: EventPath,
        query: KillHistoryQuery,
        success: Schema.toEncoded(KillHistoryResponse),
        error: httpErrors(400, 404),
      },
    )
      .annotate(OpenApi.Summary, "List event kill history summaries")
      .annotate(
        OpenApi.Description,
        "Read visible kills in descending (killedAt, id) order. Filter by hero or member. Cursors are opaque and scoped to the Organization, event and filters. Continuation reads current data, not a frozen snapshot. Full participants and map data are available from kill detail and timeline endpoints.",
      ),
    HttpApiEndpoint.get(
      "getEventKillDetail",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/kills/:killId",
      {
        params: EventHeroKillPath,
        success: EventKillDetailResponse,
        error: httpErrors(404),
      },
    )
      .annotate(OpenApi.Summary, "Get kill details")
      .annotate(
        OpenApi.Description,
        "Includes participants, the scoring breakdown and matching loots.",
      ),
    HttpApiEndpoint.patch(
      "updateEventKillPoint",
      "/guilds/:guildId/events/:eventId/kills/:killId/points/:killPointId",
      {
        params: EventKillPointPath,
        payload: UpdateKillPointRequest,
        success: HttpApiSchema.Empty(200),
        error: httpErrors(404),
      },
    )
      .annotate(OpenApi.Summary, "Update kill point")
      .annotate(
        OpenApi.Description,
        "Apply a signed manual points delta for a specific kill participant (OWNER/ADMIN only). Automatically recalculates ranking.",
      ),
    HttpApiEndpoint.get(
      "getEventKillTimeline",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/kills/:killId/timeline",
      {
        params: EventHeroKillPath,
        success: EventKillTimelineResponse,
        error: httpErrors(404),
      },
    )
      .annotate(OpenApi.Summary, "Get kill timeline data")
      .annotate(
        OpenApi.Description,
        "Includes map assignments and coverage gaps.",
      ),
    HttpApiEndpoint.get(
      "getHeroCoverageGaps",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/coverage-gaps",
      {
        params: EventHeroPath,
        success: HeroCoverageGapsResponse,
      },
    )
      .annotate(OpenApi.Summary, "Get hero coverage gaps")
      .annotate(
        OpenApi.Description,
        "Periods when the hero's maps were unassigned or uncovered.",
      ),
    HttpApiEndpoint.get(
      "getMapCoverageGaps",
      "/guilds/:guildId/events/:eventId/maps/:mapId/coverage-gaps",
      {
        params: EventMapPath,
        success: CoverageGapsResponse,
      },
    )
      .annotate(OpenApi.Summary, "Get map coverage gaps")
      .annotate(
        OpenApi.Description,
        "Periods when the map was unassigned or uncovered.",
      ),
    HttpApiEndpoint.get(
      "getActiveGapForMap",
      "/guilds/:guildId/events/:eventId/maps/:mapId/active-gap",
      {
        params: EventMapPath,
        success: ActiveCoverageGapResponse,
      },
    )
      .annotate(OpenApi.Summary, "Get active coverage gap for map")
      .annotate(OpenApi.Description, "Null when the map has no ongoing gap."),
    HttpApiEndpoint.get(
      "getActiveGapsForHero",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/active-gaps",
      {
        params: EventHeroPath,
        success: CoverageGapsResponse,
      },
    ).annotate(OpenApi.Summary, "Get all active coverage gaps for hero"),
    HttpApiEndpoint.get(
      "getHeroPresenceStats",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/presence-stats",
      {
        params: EventHeroPath,
        success: HeroPresenceStatsResponse,
      },
    )
      .annotate(OpenApi.Summary, "Get presence statistics for hero")
      .annotate(
        OpenApi.Description,
        "Aggregated over the members assigned to the hero's maps.",
      ),
    HttpApiEndpoint.get(
      "getHeroRespawnConfig",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/respawn-config",
      {
        params: EventHeroPath,
        success: HeroRespawnConfigResponse,
      },
    )
      .annotate(OpenApi.Summary, "Get hero respawn configuration")
      .annotate(
        OpenApi.Description,
        "Includes the current respawn window and the default respawn times.",
      ),
    HttpApiEndpoint.post(
      "closeRespawnWindow",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/close-respawn-window",
      {
        params: EventHeroPath,
        payload: CloseRespawnWindowRequest,
        success: HttpApiSchema.Empty(200),
        error: httpErrors(400, 404, 409),
      },
    )
      .annotate(OpenApi.Summary, "Close hero respawn window")
      .annotate(
        OpenApi.Description,
        "Optionally opens a new window with the given or default times.",
      ),
    HttpApiEndpoint.post(
      "openRespawnWindow",
      "/guilds/:guildId/events/:eventId/heroes/:heroId/open-respawn-window",
      {
        params: EventHeroPath,
        payload: OpenRespawnWindowRequest,
        success: HttpApiSchema.Empty(200),
        error: httpErrors(400, 404, 409),
      },
    )
      .annotate(OpenApi.Summary, "Open hero respawn window")
      .annotate(OpenApi.Description, "Uses the given or default times."),
    HttpApiEndpoint.get("listPinnedEvents", "/guilds/:guildId/pinned-events", {
      params: EventOrganizationPath,
      success: PinnedEventsResponse,
    }).annotate(OpenApi.Summary, "List active pinned events"),
    HttpApiEndpoint.put("pinEvent", "/guilds/:guildId/events/:eventId/pin", {
      params: EventPath,
      success: PinnedEventResponse,
      error: httpErrors(404, 409),
    }).annotate(OpenApi.Summary, "Pin an active event"),
    HttpApiEndpoint.delete(
      "unpinEvent",
      "/guilds/:guildId/events/:eventId/pin",
      {
        params: EventPath,
        success: HttpApiSchema.Empty(204),
      },
    ).annotate(OpenApi.Summary, "Unpin an event"),
  )
  .middleware(BearerSecurityMiddleware) {}
