import { BandSection } from "@lootlog/ui/components/band-section";
import { useQueryClient } from "@tanstack/react-query";
import { Checkbox } from "@lootlog/ui/components/checkbox";
import { Label } from "@lootlog/ui/components/label";
import { useId, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import { UnsavedChangesBar } from "@/components/ui/unsaved-changes-bar";
import { RecalculateDialog } from "./components/scoring/recalculate-dialog";

import {
  DEFAULT_ADVANCED_EVENT_SCORING_RULES,
  type EventScoringMode,
  type EventScoringRules,
} from "@lootlog/domain/scoring";
import {
  normalizeEventScoringMode,
  normalizeEventScoringRules,
} from "@lootlog/domain/scoring-normalization";

import { getApiErrorMessage } from "@lootlog/client/transport";
import { ScoringRulesEditor } from "./components/scoring/scoring-rules-editor";
import { ScoringModeSelector } from "./components/scoring/scoring-mode-selector";
import {
  type EventOverviewResponseDto,
  useUpdateEvent,
  useListEventHeroTimers,
} from "@lootlog/client/main";

import { invalidateEventDetailQueries } from "./hooks/mutations/invalidate-event-queries";

import { hasValidScoringNumbers } from "./utils/scoring-number-validation";

interface EventScoringFormData {
  scoringMode: EventScoringMode;
  scoringRules: EventScoringRules;
}

const toScoringDefaults = (
  event: EventOverviewResponseDto,
): EventScoringFormData => {
  const scoringMode = normalizeEventScoringMode(event.scoringMode);

  return {
    scoringMode,
    scoringRules:
      scoringMode === "ADVANCED"
        ? normalizeEventScoringRules(event.scoringRules)
        : normalizeEventScoringRules(DEFAULT_ADVANCED_EVENT_SCORING_RULES),
  };
};

export const EventEditScoringForm = ({
  event,
  routeParams,
}: {
  event: EventOverviewResponseDto;
  routeParams: {
    guildId: string;
    eventId: string;
  };
}) => {
  const { t } = useTranslation();
  const modeHeadingId = useId();
  const queryClient = useQueryClient();

  const updateEvent = useUpdateEvent({
    mutation: {
      onSuccess: () => {
        invalidateEventDetailQueries(
          queryClient,
          routeParams.guildId,
          routeParams.eventId,
        );
      },
    },
  });

  const form = useForm<EventScoringFormData>({
    defaultValues: toScoringDefaults(event),
  });

  const activationId = useId();
  const [selected, setSelected] = useState<string[]>([]);

  const timers = useListEventHeroTimers(routeParams, {
    query: { enabled: form.formState.isDirty },
  });

  const windows =
    timers.data?.flatMap((timer) =>
      timer.windowId && !timer.reviewOnly ? [timer.windowId] : [],
    ) ?? [];

  const immediate =
    selected.length > 0 &&
    windows.length === selected.length &&
    windows.every((id) => selected.includes(id));

  const scoringMode = normalizeEventScoringMode(
    useWatch({
      control: form.control,
      name: "scoringMode",
      defaultValue: toScoringDefaults(event).scoringMode,
    }),
  );

  const onSubmit = async (data: EventScoringFormData) => {
    const normalizedMode = normalizeEventScoringMode(data.scoringMode);

    const normalizedScoringRules =
      normalizedMode === "ADVANCED"
        ? normalizeEventScoringRules(data.scoringRules)
        : normalizeEventScoringRules(DEFAULT_ADVANCED_EVENT_SCORING_RULES);

    try {
      const request: Parameters<typeof updateEvent.mutateAsync>[0]["data"] = {
        scoringMode: normalizedMode,
        ...(immediate && {
          applyScoringToWindowIds: selected,
          expectedUpdatedAt: event.updatedAt,
        }),
      };

      if (normalizedMode === "ADVANCED")
        request.scoringRules = normalizedScoringRules;
      await updateEvent.mutateAsync({
        pathParams: routeParams,
        data: request,
      });
      setSelected([]);
      form.reset({
        scoringMode: normalizedMode,
        scoringRules: normalizedScoringRules,
      });
      toast.success(t("events.scoring.saveSuccess"));
    } catch (error) {
      toast.error(getApiErrorMessage(error) ?? t("events.scoring.saveError"));
    }
  };

  return (
    <>
      <h1 className="sr-only">{event.name}</h1>

      <form className="pb-24" onSubmit={form.handleSubmit(onSubmit)}>
        <BandSection
          id={modeHeadingId}
          title={t("events.scoring.mode")}
          trailing={
            <RecalculateDialog
              event={event}
              params={routeParams}
              disabled={form.formState.isDirty}
            />
          }
        >
          <Controller
            control={form.control}
            name="scoringMode"
            render={({ field }) => (
              <ScoringModeSelector
                aria-labelledby={modeHeadingId}
                value={normalizeEventScoringMode(field.value)}
                onChange={(mode) => field.onChange(mode)}
              />
            )}
          />
        </BandSection>

        {scoringMode === "ADVANCED" && (
          <BandSection
            id="event-scoring-rules"
            title={t("events.scoring.title")}
            wide
          >
            <Controller
              control={form.control}
              name="scoringRules"
              rules={{
                validate: (value) =>
                  hasValidScoringNumbers(value) ||
                  t("events.scoring.validation.invalidRules"),
              }}
              render={({ field, fieldState }) => (
                <ScoringRulesEditor
                  value={field.value}
                  onChange={field.onChange}
                  error={fieldState.error?.message}
                  ref={field.ref}
                />
              )}
            />
          </BandSection>
        )}

        {form.formState.isDirty && windows.length > 0 && (
          <div className="flex items-start gap-2 p-5">
            <Checkbox
              id={activationId}
              checked={immediate}
              onCheckedChange={(checked) => setSelected(checked ? windows : [])}
            />
            <Label htmlFor={activationId}>
              {t("events.guard.applyEvent", { count: windows.length })}
            </Label>
          </div>
        )}
        <UnsavedChangesBar
          isDirty={form.formState.isDirty}
          isSubmitting={form.formState.isSubmitting}
          onReset={() => {
            setSelected([]);
            form.reset(toScoringDefaults(event));
          }}
        />
      </form>
    </>
  );
};
