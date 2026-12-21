import type {
  EventOverviewResponseDto,
  EventMapsResponseDto,
} from "@lootlog/client/main";
import { normalizeEventScoringRules } from "@lootlog/domain/scoring-normalization";
import { templatePrefix, isEventTemplate } from "./event-activity";
import { getTargetPolicy } from "./target-policy";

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
