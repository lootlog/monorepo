import { EventEditRulebookSkeleton } from "./event-edit-rulebook-skeleton";
import { EventLoadError } from "./components/event-load-error";
import { useEventRoute } from "./hooks/queries/use-event-route";
import { BandSection } from "@lootlog/ui/components/band-section";
import { useId } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import { UnsavedChangesBar } from "@/components/ui/unsaved-changes-bar";
import { Textarea } from "@lootlog/ui/components/textarea";
import type { EventOverviewResponseDto } from "@lootlog/client/main";

import { useUpdateEventDetails } from "./hooks/mutations/use-update-event-details";

interface EventRulebookFormData {
  rulebookMarkdown: string;
}

const toRulebookDefaults = (
  event: EventOverviewResponseDto,
): EventRulebookFormData => ({
  rulebookMarkdown: event.rulebookMarkdown ?? "",
});

export const EventEditRulebookPage = () => {
  const { t } = useTranslation();
  const rulebookFieldId = useId();
  const { event, error, isLoading, refetch, routeParams } = useEventRoute();

  const updateEvent = useUpdateEventDetails(routeParams);

  const form = useForm<EventRulebookFormData>({
    values: event ? toRulebookDefaults(event) : undefined,
    resetOptions: { keepFieldsRef: true },
  });

  const onSubmit = async (data: EventRulebookFormData) => {
    const normalizedRulebookMarkdown = data.rulebookMarkdown.trim();

    try {
      await updateEvent.mutateAsync({
        pathParams: routeParams,
        data: {
          rulebookMarkdown: normalizedRulebookMarkdown,
        },
      });
      form.reset({
        rulebookMarkdown: normalizedRulebookMarkdown,
      });
      toast.success(t("events.rulebook.saveSuccess"));
    } catch {
      toast.error(t("events.rulebook.saveError"));
    }
  };

  if (isLoading) {
    return <EventEditRulebookSkeleton />;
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
        <BandSection id="event-rulebook" title={t("events.rulebook.label")}>
          <Textarea
            id={rulebookFieldId}
            aria-labelledby="event-rulebook"
            {...form.register("rulebookMarkdown")}
            placeholder={t("events.rulebook.placeholder")}
            className="min-h-[360px]"
          />
        </BandSection>

        <UnsavedChangesBar
          isDirty={form.formState.isDirty}
          isSubmitting={form.formState.isSubmitting}
          onReset={() => form.reset()}
        />
      </form>
    </>
  );
};
