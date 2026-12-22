import { useGuildId } from "@/hooks/context/use-guild-id";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import {
  getListEventsQueryKey,
  useCreateEvent,
  useUpdateEvent,
  type CreateEventDto,
  type CreateEventDtoHeroNpcsItem,
} from "@lootlog/client/main";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useEffectEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import {
  DEFAULT_ADVANCED_EVENT_SCORING_RULES,
  type EventScoringMode,
} from "@lootlog/domain/scoring";
import { normalizeEventScoringRules } from "@lootlog/domain/scoring-normalization";
import { getApiErrorMessage } from "@lootlog/client/transport";
import { templatePrefix } from "../../utils/event-activity";
import { canConfigureScoring } from "../../utils/event-access";
import { toTargetRequest, type TargetPolicy } from "../../utils/target-policy";
import { hasValidScoringNumbers } from "../../utils/scoring-number-validation";

export type DraftTarget = Pick<
  CreateEventDtoHeroNpcsItem,
  "locations" | "npcName" | "npcId" | "npcLvl" | "maps" | "scoringRules"
> & { policy: TargetPolicy };

export interface EventCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export type DraftValues = {
  name: string;
  world: string;
  startsAt: Date;
  endsAt?: Date;
  signupOpensAt?: Date;
  rankingPeriod: NonNullable<CreateEventDto["rankingPeriod"]>;
  assignmentTimeoutMinutes: number;
  mapAssignmentCap: number;
  participationConfirmationMinutes: number;
  rulebookMarkdown: string;
  basePointsPerKill?: number;
  scoringMode: EventScoringMode;
  scoringRules: ReturnType<typeof normalizeEventScoringRules>;
  targets: DraftTarget[];
};

const defaults = (): DraftValues => ({
  name: "",
  world: "",
  startsAt: new Date(),
  endsAt: undefined,
  signupOpensAt: undefined,
  rankingPeriod: "LIFETIME",
  assignmentTimeoutMinutes: 5,
  mapAssignmentCap: 0,
  participationConfirmationMinutes: 0,
  rulebookMarkdown: "",
  scoringMode: "SIMPLE",
  scoringRules: normalizeEventScoringRules(
    DEFAULT_ADVANCED_EVENT_SCORING_RULES,
  ),
  targets: [],
});

const eventDraftRequest = (
  values: DraftValues,
  canScore: boolean,
  asTemplate: boolean,
) => ({
  name: (asTemplate ? templatePrefix : "") + values.name.trim(),
  startsAt: values.startsAt.toISOString(),
  signupOpensAt: values.signupOpensAt?.toISOString() ?? null,
  rankingPeriod: values.rankingPeriod,
  assignmentTimeoutMinutes: values.assignmentTimeoutMinutes,
  mapAssignmentCap: values.mapAssignmentCap,
  participationConfirmationMinutes: values.participationConfirmationMinutes,
  heroNpcs: values.targets.map(({ policy, scoringRules, ...target }) => ({
    ...target,
    ...(canScore && { scoringRules }),
    ...toTargetRequest(policy, canScore),
  })),
  ...(canScore && {
    basePointsPerKill: values.basePointsPerKill,
    rulebookMarkdown: values.rulebookMarkdown,
    scoringMode: values.scoringMode,
    scoringRules:
      values.scoringMode === "ADVANCED" ? values.scoringRules : undefined,
  }),
});

export function useEventCreateDialog({ onOpenChange }: EventCreateDialogProps) {
  const { t } = useTranslation();
  const guildId = useGuildId() ?? "";
  const { data: access } = useGuildPermissions();
  const canScore = canConfigureScoring(access);
  const navigate = useNavigate();
  const client = useQueryClient();
  const create = useCreateEvent();
  const update = useUpdateEvent();
  const [values, set] = useState(defaults);
  const [step, setStep] = useState(1);

  const [draft, setDraft] = useState<{
    id: string;
    updatedAt: string;
    version: string;
  }>();

  const [failedSave, setFailedSave] = useState<{
    message: string;
    version: string;
  }>();

  const [copying, setCopying] = useState(false);
  const busy = copying || create.isPending || update.isPending;
  const version = JSON.stringify(values);
  const dirty = draft && draft.version !== version;

  const failure =
    failedSave?.version === version ? failedSave.message : undefined;

  const error = !values.name.trim()
    ? t("events.createDialog.nameRequired")
    : !values.world.trim()
      ? t("events.createDialog.worldRequired")
      : values.endsAt && values.endsAt <= values.startsAt
        ? t("events.createDialog.endDateMustBeAfterStart")
        : values.scoringMode === "ADVANCED" &&
            !hasValidScoringNumbers(values.scoringRules)
          ? t("events.scoring.validation.invalidRules")
          : null;

  const save = async (mode: "draft" | "template" | "publish" = "draft") => {
    const publish = mode === "publish";

    if (!guildId || busy || error) return false;

    const data = eventDraftRequest(values, canScore, mode === "template");

    try {
      const result = draft
        ? await update.mutateAsync({
            pathParams: { guildId, eventId: draft.id },
            data: {
              ...data,
              endsAt: values.endsAt?.toISOString() ?? null,
              expectedUpdatedAt: draft.updatedAt,
              status: publish ? "PUBLISHED" : "DRAFT",
            },
          })
        : await create.mutateAsync({
            pathParams: { guildId },
            data: {
              ...data,
              world: values.world.trim(),
              endsAt: values.endsAt?.toISOString(),
              status: "DRAFT",
            },
          });

      setDraft({ id: result.id, updatedAt: result.updatedAt, version });
      setFailedSave(undefined);

      if (!draft || mode !== "draft")
        void client.invalidateQueries({
          queryKey: getListEventsQueryKey({ guildId }),
        });

      if (mode === "template") {
        toast.success(t("events.wizard.templateSaved"));
        onOpenChange(false);
      } else if (publish) {
        toast.success(t("events.createDialog.success"));
        onOpenChange(false);
        void navigate({
          to: "/$guildId/events/$eventId",
          params: { guildId, eventId: result.id },
        });
      }

      return true;
    } catch (cause) {
      setFailedSave({
        version,
        message: getApiErrorMessage(cause)?.includes("Event changed")
          ? t("events.wizard.stale")
          : t("events.wizard.failed"),
      });

      return false;
    }
  };

  const persist = useEffectEvent(() => {
    if (!busy && dirty && !failure) void save();
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- debounce valid edits to the server-side event draft
  useEffect(() => {
    if (!dirty || busy || failure || error) return;
    const timer = window.setTimeout(persist, 750);

    return () => window.clearTimeout(timer);
  }, [version, busy, dirty, failure, error]);

  const close = async () => {
    if (busy) return;

    if (dirty && !failure && !error && !(await save())) return;

    if (dirty && (error || failure)) toast.error(t("events.wizard.unsaved"));
    void client.invalidateQueries({
      queryKey: getListEventsQueryKey({ guildId }),
    });
    onOpenChange(false);
  };

  const next = async () => {
    if (busy) return;

    if (error) {
      toast.error(error);

      return;
    }

    if (step === 5) {
      await save("publish");

      return;
    }

    if (!draft && !(await save())) return;
    setStep(step + 1);
  };

  return {
    values,
    setCopying,
    set,
    step,
    setStep,
    canScore,
    close,
    next,
    busy,
    t,
    draft,
    dirty,
    failure,
    save,
    error,
    guildId,
  };
}
