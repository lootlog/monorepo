import { toNonNegativeInteger } from "@/utils/to-non-negative-integer";
import {
  EventSettingsFields,
  type EventSettingsFormData,
} from "./event-settings-fields";
import { EventLoadError } from "./components/event-load-error";
import { useEventRoute } from "./hooks/queries/use-event-route";

import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import { UnsavedChangesBar } from "@/components/ui/unsaved-changes-bar";
import {
  fromDateTimeLocalValueToIso,
  toDateTimeLocalValue,
} from "./utils/date-time-local";
import type { EventOverviewResponseDto } from "@lootlog/client/main";

import { useUpdateEventDetails } from "./hooks/mutations/use-update-event-details";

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
  const { event, error, isLoading, refetch, routeParams } = useEventRoute();

  const updateEvent = useUpdateEventDetails(routeParams);

  const form = useForm<EventSettingsFormData>({
    values: event ? toSettingsDefaults(event) : undefined,
    resetOptions: { keepFieldsRef: true },
  });

  const onSubmit = async (data: EventSettingsFormData) => {
    if (!event) {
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

      const normalizedAssignmentTimeoutMinutes = toNonNegativeInteger(
        data.assignmentTimeoutMinutes,
        5,
      );

      const normalizedParticipationConfirmationMinutes = toNonNegativeInteger(
        data.participationConfirmationMinutes,
      );

      const normalizedMapAssignmentCap = toNonNegativeInteger(
        data.mapAssignmentCap,
      );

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
        <EventSettingsFields form={form} />
        <UnsavedChangesBar
          isDirty={form.formState.isDirty}
          isSubmitting={form.formState.isSubmitting}
          onReset={() => form.reset()}
        />
      </form>
    </>
  );
};
