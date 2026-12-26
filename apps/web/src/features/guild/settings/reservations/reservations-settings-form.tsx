import { BandSection } from "@lootlog/ui/components/band-section";
import { getGuildSettingsErrorMessage } from "../get-guild-settings-error-message";
import { useForm } from "react-hook-form";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { toast } from "@lootlog/ui/lib/toast";

import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@lootlog/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import {
  RESERVATION_TIME_GRANULARITY_OPTIONS,
  resolveReservationSettings,
} from "@lootlog/domain/reservations";
import { UnsavedChangesBar } from "@/components/ui/unsaved-changes-bar";
import { useGuildId } from "@/hooks/context/use-guild-id";
import {
  getGetGuildByIdQueryKey,
  invalidateGetGuildById,
  useUpdateGuildConfig,
  type GuildResponseDto,
} from "@lootlog/client/main";
import {
  createReservationsSettingsFormSchema,
  type ReservationsSettingsFormValues,
} from "./reservations-form.schema";
import { ReservationNumberField } from "./reservation-number-field";

type ReservationsSettingsFormProps = {
  guild: GuildResponseDto;
};

export const ReservationsSettingsForm = ({
  guild,
}: ReservationsSettingsFormProps) => {
  const { t } = useTranslation();
  const guildId = useGuildId();
  const queryClient = useQueryClient();

  const { mutate: updateGuildConfig, isPending } = useUpdateGuildConfig();

  const form = useForm<ReservationsSettingsFormValues>({
    resolver: standardSchemaResolver(createReservationsSettingsFormSchema(t)),
    values: resolveReservationSettings(guild),
    resetOptions: { keepDirtyValues: true },
  });

  function onSubmit(values: ReservationsSettingsFormValues) {
    if (isPending) return;

    updateGuildConfig(
      {
        pathParams: { guildId: guildId ?? "" },
        data: values,
      },
      {
        onSuccess: async (data) => {
          if (guildId) {
            queryClient.setQueryData(
              getGetGuildByIdQueryKey({ guildId }),
              data,
            );
            await invalidateGetGuildById(queryClient, {
              guildId,
            });
          }

          toast.success(t("settings.reservations.toasts.updateSuccess"));
          form.reset(values, { keepDirtyValues: false });
        },
        onError: (error) => {
          toast.error(
            getGuildSettingsErrorMessage(error, t) ??
              t("settings.reservations.toasts.updateError"),
          );
        },
      },
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <BandSection
          id="reservation-settings-duration"
          title={t("settings.reservations.duration.title")}
        >
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] items-start gap-4">
            <ReservationNumberField
              control={form.control}
              name="reservationMinDurationMinutes"
              label={t("settings.reservations.fields.minDuration.label")}
            />

            <ReservationNumberField
              control={form.control}
              name="reservationMaxDurationMinutes"
              label={t("settings.reservations.fields.maxDuration.label")}
            />
          </div>
        </BandSection>
        <BandSection
          id="reservation-settings-schedule"
          title={t("settings.reservations.schedule.title")}
          description={t("settings.reservations.schedule.description")}
        >
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] items-start gap-4">
            <FormField
              control={form.control}
              name="reservationTimeGranularityMinutes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t("settings.reservations.fields.granularity.label")}
                  </FormLabel>
                  <Select
                    value={String(field.value)}
                    onValueChange={(value) => field.onChange(Number(value))}
                    items={RESERVATION_TIME_GRANULARITY_OPTIONS.map(
                      (value) => ({
                        value: String(value),
                        label: t(
                          "settings.reservations.fields.granularity.option",
                          { minutes: value },
                        ),
                      }),
                    )}
                  >
                    <FormControl
                      render={
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      }
                    />
                    <SelectContent>
                      {RESERVATION_TIME_GRANULARITY_OPTIONS.map((value) => (
                        <SelectItem key={value} value={String(value)}>
                          {t(
                            "settings.reservations.fields.granularity.option",
                            { minutes: value },
                          )}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    {t("settings.reservations.fields.granularity.description")}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <ReservationNumberField
              control={form.control}
              name="reservationMaxAdvanceDays"
              label={t("settings.reservations.fields.maxAdvance.label")}
              description={t(
                "settings.reservations.fields.maxAdvance.description",
              )}
            />
          </div>
        </BandSection>
        <BandSection
          id="reservation-settings-limits"
          title={t("settings.reservations.limits.title")}
        >
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] items-start gap-4">
            <ReservationNumberField
              control={form.control}
              name="reservationActiveLimitPerSpot"
              label={t("settings.reservations.fields.activeLimit.label")}
              description={t(
                "settings.reservations.fields.activeLimit.description",
              )}
            />
          </div>
        </BandSection>

        <UnsavedChangesBar
          isDirty={form.formState.isDirty}
          isSubmitting={isPending}
          onReset={() => form.reset(undefined, { keepDirtyValues: false })}
        />
      </form>
    </Form>
  );
};
