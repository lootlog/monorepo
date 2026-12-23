import { EventSelect } from "./components/shared/event-select";
import { EventDateTimePicker } from "./components/shared/event-date-time-picker";
import { EventAssignmentFields } from "./event-assignment-fields";
import { BandSection } from "@lootlog/ui/components/band-section";
import { FieldError } from "@lootlog/ui/components/field";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useId } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";

export interface EventSettingsFormData {
  name: string;
  startsAt: string;
  endsAt: string;
  signupOpensAt: string;
  rankingPeriod: "WEEKLY" | "MONTHLY" | "LIFETIME";
  assignmentTimeoutMinutes: number;
  participationConfirmationMinutes: number;
  mapAssignmentCap: number;
}

export function EventSettingsFields({
  form,
}: {
  form?: UseFormReturn<EventSettingsFormData>;
}) {
  const { t } = useTranslation();
  const prefix = useId();

  return (
    <div aria-busy={!form} className="@container/settings">
      <BandSection
        id="event-settings-general"
        title={t("events.settings.sections.general")}
      >
        <div className="grid gap-4">
          <div className="space-y-2">
            <Label htmlFor={`${prefix}-name`}>
              {t("events.settings.nameLabel")}
            </Label>
            {form ? (
              <Input
                id={`${prefix}-name`}
                aria-invalid={Boolean(form.formState.errors.name)}
                aria-describedby={
                  form.formState.errors.name
                    ? `${prefix}-name-error`
                    : undefined
                }
                {...form.register("name", {
                  validate: (name) => Boolean(name.trim()),
                })}
              />
            ) : (
              <Skeleton className="h-9 w-full" />
            )}
            {form?.formState.errors.name && (
              <FieldError id={`${prefix}-name-error`}>
                {t("events.createDialog.nameRequired")}
              </FieldError>
            )}
          </div>
          <div className="grid gap-3 @[36rem]/settings:grid-cols-2">
            {(["startsAt", "endsAt", "signupOpensAt"] as const).map((field) => (
              <div key={field} className="min-w-0 space-y-2">
                <Label htmlFor={`${prefix}-${field}`}>
                  {t(`events.settings.${field}`)}
                </Label>
                {form ? (
                  <Controller
                    name={field}
                    control={form.control}
                    rules={{
                      validate: (value, { startsAt }) =>
                        field !== "endsAt" ||
                        !value ||
                        value > startsAt ||
                        t("events.settings.endDateMustBeAfterStart"),
                    }}
                    render={({ field: input, fieldState: { error } }) => (
                      <>
                        <EventDateTimePicker
                          id={`${prefix}-${field}`}
                          value={input.value}
                          onChange={input.onChange}
                          required={field === "startsAt"}
                          aria-invalid={Boolean(error)}
                          aria-describedby={
                            error ? `${prefix}-${field}-error` : undefined
                          }
                        />
                        {error && (
                          <FieldError id={`${prefix}-${field}-error`}>
                            {error.message}
                          </FieldError>
                        )}
                      </>
                    )}
                  />
                ) : (
                  <Skeleton className="h-9 w-full" />
                )}
              </div>
            ))}
            {form ? (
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
            ) : (
              <div className="grid gap-2">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-9 w-full" />
              </div>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {t("events.settings.datesHint")}
          </p>
        </div>
      </BandSection>
      <BandSection
        id="event-settings-assignments"
        title={t("events.settings.sections.assignments")}
      >
        <EventAssignmentFields
          input={
            form
              ? (field) => form.register(field, { valueAsNumber: true })
              : undefined
          }
        />
      </BandSection>
    </div>
  );
}
