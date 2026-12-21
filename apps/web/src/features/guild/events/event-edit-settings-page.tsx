import {
  EventSettingsFields,
  type EventSettingsFormData,
} from "./event-settings-fields";
import { EventLoadError } from "./components/event-load-error";
import { useEventEditRoute } from "./hooks/queries/use-event-edit-route";
import { useQueryClient } from "@tanstack/react-query";
import { EventSelect } from "./components/shared/event-select";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import { UnsavedChangesBar } from "@/components/ui/unsaved-changes-bar";
import {
  fromDateTimeLocalValueToIso,
  toDateTimeLocalValue,
} from "./utils/date-time-local";
import {
  type EventOverviewResponseDto,
  useUpdateEvent,
} from "@lootlog/client/main";

import { invalidateEventDetailQueries } from "./hooks/mutations/invalidate-event-queries";

const toSettingsDefaults = (
  event: EventOverviewResponseDto,
): EventSettingsFormData => ({
  name: event.name,
  signupOpensAt: toDateTimeLocalValue(event.signupOpensAt),
  rankingPeriod: event.rankingPeriod ?? "LIFETIME",
  startsAt: toDateTimeLocalValue(event.startsAt ?? event.createdAt),
  endsAt: toDateTimeLocalValue(event.endsAt),
  assignmentTimeoutMinutes: event.assignmentTimeoutMinutes ?? 5,
  participationConfirmationMinutes: event.participationConfirmationMinutes ?? 0,
  mapAssignmentCap: event.mapAssignmentCap ?? 0,
});

export const EventEditSettingsPage = () => {
  const { t } = useTranslation();
  const { event, error, isLoading, refetch, routeParams } = useEventEditRoute();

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

  const form = useForm<EventSettingsFormData>({
    values: event ? toSettingsDefaults(event) : undefined,
    resetOptions: { keepFieldsRef: true },
  });

  const onSubmit = async (data: EventSettingsFormData) => {
    if (!event) {
      return;
    }

    if (data.endsAt && data.startsAt && data.endsAt <= data.startsAt) {
      toast.error(t("events.settings.endDateMustBeAfterStart"));

      return;
    }

    try {
      const startsAt = fromDateTimeLocalValueToIso(data.startsAt);
      const endsAtIso = fromDateTimeLocalValueToIso(data.endsAt);
      let normalizedEndsAt: string | null | undefined;

      if (data.endsAt) {
        normalizedEndsAt = endsAtIso;
      } else if (event.endsAt) {
        normalizedEndsAt = null;
      }

      const normalizedAssignmentTimeoutMinutes = Number.isFinite(
        data.assignmentTimeoutMinutes,
      )
        ? Math.max(0, Math.round(data.assignmentTimeoutMinutes))
        : 5;

      const normalizedParticipationConfirmationMinutes = Number.isFinite(
        data.participationConfirmationMinutes,
      )
        ? Math.max(0, Math.round(data.participationConfirmationMinutes))
        : 0;

      const normalizedMapAssignmentCap = Number.isFinite(data.mapAssignmentCap)
        ? Math.max(0, Math.round(data.mapAssignmentCap))
        : 0;

      const normalizedName = data.name.trim();

      await updateEvent.mutateAsync({
        pathParams: routeParams,
        data: {
          name: normalizedName,
          signupOpensAt:
            fromDateTimeLocalValueToIso(data.signupOpensAt) ?? null,
          rankingPeriod: data.rankingPeriod,
          startsAt,
          endsAt: normalizedEndsAt,
          assignmentTimeoutMinutes: normalizedAssignmentTimeoutMinutes,
          participationConfirmationMinutes:
            normalizedParticipationConfirmationMinutes,
          mapAssignmentCap: normalizedMapAssignmentCap,
        },
      });
      form.reset({
        name: normalizedName,
        signupOpensAt: data.signupOpensAt,
        rankingPeriod: data.rankingPeriod,
        startsAt: data.startsAt,
        endsAt: data.endsAt,
        assignmentTimeoutMinutes: normalizedAssignmentTimeoutMinutes,
        participationConfirmationMinutes:
          normalizedParticipationConfirmationMinutes,
        mapAssignmentCap: normalizedMapAssignmentCap,
      });
      toast.success(t("events.settings.saveSuccess"));
    } catch {
      toast.error(t("events.settings.saveError"));
    }
  };

  if (isLoading) {
    return <EventSettingsFields />;
  }

  if (error || !event) {
    return (
      <EventLoadError
        backTo="event"
        guildId={routeParams.guildId}
        eventId={routeParams.eventId}
        error={error}
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <>
      <h1 className="sr-only">{event.name}</h1>

      <form className="pb-24" onSubmit={form.handleSubmit(onSubmit)}>
        <EventSettingsFields register={form.register} />
        <div className="max-w-md p-4">
          <Controller
            control={form.control}
            name="rankingPeriod"
            render={({ field }) => (
              <EventSelect
                label={t("events.period.label")}
                values={["LIFETIME", "WEEKLY", "MONTHLY"]}
                value={field.value}
                onChange={field.onChange}
                describe={(value) => t(`events.period.${value}`)}
              />
            )}
          />
        </div>
        <UnsavedChangesBar
          isDirty={form.formState.isDirty}
          isSubmitting={form.formState.isSubmitting}
          onReset={() => form.reset()}
        />
      </form>
    </>
  );
};
