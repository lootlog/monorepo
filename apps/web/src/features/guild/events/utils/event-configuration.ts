import {
  getListEventMapsQueryOptions,
  getShowEventQueryOptions,
  type EventOverviewResponseDto,
  type EventMapsResponseDto,
} from "@lootlog/client/main";
import type { QueryClient } from "@tanstack/react-query";
import { normalizeEventScoringRules } from "@lootlog/domain/scoring-normalization";
import { templatePrefix, isEventTemplate } from "./event-activity";
import type { EventKind } from "./event-draft";
import { getTargetPolicy } from "./target-policy";

const getEventKind = ({
  endsAt,
  heroNpcs,
}: Pick<EventOverviewResponseDto, "endsAt" | "heroNpcs">): EventKind =>
  !endsAt &&
  heroNpcs.length > 0 &&
  heroNpcs.every(
    (hero) => hero.guardMode === "AUTOMATIC" && hero.rollover === "KEEP",
  )
    ? "PERMANENT"
    : "TIMED";

export function eventConfiguration(
  event: EventOverviewResponseDto,
  layout: EventMapsResponseDto,
  canScore: boolean,
) {
  const byId = new Map(layout.heroNpcs.map((hero) => [hero.id, hero]));

  if (event.id !== layout.id || byId.size !== event.heroNpcs.length)
    throw new Error("Event layout changed");

  const targets = event.heroNpcs.map((hero) => {
    const layoutHero = byId.get(hero.id);

    if (!layoutHero) throw new Error("Target layout changed");

    const definition = ({
      mapId,
      mapName,
      spotOverrides,
    }: (typeof layoutHero.maps)[number]) => ({
      mapId,
      mapName,
      ...(spotOverrides && { spotOverrides }),
    });

    return {
      npcName: hero.npcName,
      npcId: hero.npcId ?? undefined,
      npcLvl: hero.npcLvl,
      npcIcon: hero.npcIcon,
      ...(layoutHero.locations.length > 0 && {
        locations: layoutHero.locations.map(({ name, order }) => ({
          name,
          order,
        })),
      }),
      maps: [
        ...layoutHero.locations.flatMap(({ name, maps }) =>
          maps.map((map) => ({ ...definition(map), locationName: name })),
        ),
        ...layoutHero.maps.map(definition),
      ],
      policy: getTargetPolicy(hero),
      ...(canScore &&
        hero.scoringRules && {
          scoringRules: normalizeEventScoringRules(hero.scoringRules),
        }),
    };
  });

  return {
    kind: getEventKind(event),
    name: isEventTemplate(event)
      ? event.name.slice(templatePrefix.length)
      : event.name,
    world: event.world,
    rankingPeriod: event.rankingPeriod ?? "LIFETIME",
    targets,
    participationConfirmationMinutes:
      event.participationConfirmationMinutes ?? 0,
    assignmentTimeoutMinutes: event.assignmentTimeoutMinutes ?? 5,
    mapAssignmentCap: event.mapAssignmentCap ?? 0,
    ...(canScore && {
      basePointsPerKill: event.basePointsPerKill ?? undefined,
      scoringMode: event.scoringMode,
      scoringRules: normalizeEventScoringRules(event.scoringRules),
      rulebookMarkdown: event.rulebookMarkdown ?? "",
    }),
  };
}

export async function fetchEventConfiguration(
  client: QueryClient,
  params: { guildId: string; eventId: string },
  canScore: boolean,
) {
  const [event, maps] = await Promise.all([
    client.fetchQuery({ ...getShowEventQueryOptions(params), staleTime: 0 }),
    client.fetchQuery({
      ...getListEventMapsQueryOptions(params),
      staleTime: 0,
    }),
  ]);

  return eventConfiguration(event, maps, canScore);
}
