import type {
  CreateEventDto,
  CreateEventDtoHeroNpcsItem,
  GetWorldMapQueryResult,
} from "@lootlog/client/main";
import type {
  EventScoringMode,
  EventScoringRules,
} from "@lootlog/domain/scoring";
import { omit } from "es-toolkit";
import {
  getTargetPolicy,
  toTargetRequest,
  type TargetPolicy,
} from "./target-policy";

export type DraftTarget = Pick<
  CreateEventDtoHeroNpcsItem,
  "locations" | "npcName" | "npcId" | "npcLvl" | "maps" | "scoringRules"
> & { npcIcon?: string | null; policy: TargetPolicy };

export const EVENT_KINDS = ["TIMED", "PERMANENT"] as const;

export type EventKind = (typeof EVENT_KINDS)[number];

export type EventDraft = {
  kind: EventKind;
  name: string;
  world?: string;
  startsAt: Date;
  endsAt?: Date;
  rankingPeriod: NonNullable<CreateEventDto["rankingPeriod"]>;
  assignmentTimeoutMinutes: number;
  mapAssignmentCap: number;
  participationConfirmationMinutes: number;
  rulebookMarkdown?: string;
  basePointsPerKill?: number;
  scoringMode: EventScoringMode;
  scoringRules?: EventScoringRules;
  targets: DraftTarget[];
};

export const createEventDraft = (): EventDraft => ({
  kind: "TIMED",
  name: "",
  startsAt: new Date(),
  rankingPeriod: "LIFETIME",
  assignmentTimeoutMinutes: 5,
  mapAssignmentCap: 0,
  participationConfirmationMinutes: 0,
  scoringMode: "SIMPLE",
  targets: [],
});

const getDefaultGuardMode = (
  kind: EventKind,
  npcType: TargetPolicy["npcType"],
) => (kind === "PERMANENT" || npcType === "TITAN" ? "AUTOMATIC" : "ASSIGNED");

export const withNpcType = (
  target: DraftTarget,
  npcType: TargetPolicy["npcType"],
  kind: EventKind,
): DraftTarget => ({
  ...target,
  policy: {
    ...target.policy,
    npcType,
    guardMode: getDefaultGuardMode(kind, npcType),
  },
});

export const withEventKind = (
  target: DraftTarget,
  kind: EventKind,
): DraftTarget => ({
  ...target,
  policy: {
    ...target.policy,
    guardMode: getDefaultGuardMode(kind, target.policy.npcType),
    rollover: kind === "PERMANENT" ? "KEEP" : "CLEAR",
  },
});

export const createDraftTarget = (
  npc: Pick<DraftTarget, "npcName" | "npcId" | "npcLvl" | "npcIcon">,
  npcType: TargetPolicy["npcType"] = "EVENT_HERO",
): DraftTarget => ({
  ...npc,
  maps: [],
  policy: { ...getTargetPolicy(), npcType },
});

export const getCatalogMaps = (
  target: DraftTarget,
  areas: GetWorldMapQueryResult,
) =>
  areas
    .filter((area) =>
      area.spawns.some(
        (spawn) =>
          spawn.name === target.npcName &&
          (!target.npcId || spawn.kind === target.policy.npcType) &&
          (!target.npcLvl || spawn.lvl === target.npcLvl),
      ),
    )
    .map((area) => ({ id: area.mapId, name: area.name }));

export const toEventRequest = (
  values: EventDraft & { world: string },
  canScore: boolean,
) => ({
  name: values.name.trim(),
  world: values.world.trim(),
  startsAt: values.startsAt.toISOString(),
  endsAt:
    values.kind === "PERMANENT" ? undefined : values.endsAt?.toISOString(),
  rankingPeriod: values.rankingPeriod,
  assignmentTimeoutMinutes: values.assignmentTimeoutMinutes,
  mapAssignmentCap: values.mapAssignmentCap,
  participationConfirmationMinutes: values.participationConfirmationMinutes,
  heroNpcs: values.targets.map((target) => ({
    ...omit(target, ["policy", "scoringRules", "npcIcon"]),
    ...(canScore && { scoringRules: target.scoringRules }),
    ...toTargetRequest(target.policy, canScore),
  })),
  ...(canScore && {
    basePointsPerKill: values.basePointsPerKill,
    rulebookMarkdown: values.rulebookMarkdown,
    scoringMode: values.scoringMode,
    scoringRules:
      values.scoringMode === "ADVANCED" ? values.scoringRules : undefined,
  }),
});
