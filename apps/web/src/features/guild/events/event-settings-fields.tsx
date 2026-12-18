import { BandSection } from "@lootlog/ui/components/band-section";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useId } from "react";
import type { UseFormRegister } from "react-hook-form";
import { useTranslation } from "react-i18next";

export interface EventSettingsFormData {
  name: string;
  startsAt: string;
  endsAt: string;
  assignmentTimeoutMinutes: number;
  participationConfirmationMinutes: number;
  mapAssignmentCap: number;
}

const assignmentFields = [
  ["assignmentTimeoutMinutes", "assignmentTimeout"],
  ["participationConfirmationMinutes", "participationConfirmation"],
  ["mapAssignmentCap", "mapAssignmentCap"],
] as const;

export function EventSettingsFields({
  register,
}: {
  register?: UseFormRegister<EventSettingsFormData>;
}) {
  const { t } = useTranslation();
  const prefix = useId();

  return (
    <div aria-busy={!register} className="@container/settings">
      <BandSection
        id="event-settings-general"
        title={t("events.settings.sections.general")}
      >
        <div className="grid gap-4">
          <div className="space-y-2">
            <Label htmlFor={`${prefix}-name`}>
              {t("events.settings.nameLabel")}
            </Label>
            {register ? (
              <Input
                id={`${prefix}-name`}
                {...register("name", { required: true })}
              />
            ) : (
              <Skeleton className="h-9 w-full" />
            )}
          </div>
          <div className="grid gap-3 @[36rem]/settings:grid-cols-2">
            {(["startsAt", "endsAt"] as const).map((field) => (
              <div key={field} className="min-w-0 space-y-2">
                <Label htmlFor={`${prefix}-${field}`}>
                  {t(`events.settings.${field}`)}
                </Label>
                {register ? (
                  <Input
                    type="datetime-local"
                    id={`${prefix}-${field}`}
                    {...register(field)}
                  />
                ) : (
                  <Skeleton className="h-9 w-full" />
                )}
              </div>
            ))}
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
        <div className="grid gap-4 @[46rem]/settings:grid-cols-3">
          {assignmentFields.map(([field, label]) => (
            <div
              key={field}
              className="grid content-start gap-2 @[46rem]/settings:row-span-3 @[46rem]/settings:grid-rows-subgrid"
            >
              <Label htmlFor={`${prefix}-${field}`}>
                {t(`events.settings.${label}`)}
              </Label>
              {register ? (
                <Input
                  type="number"
                  min={0}
                  id={`${prefix}-${field}`}
                  aria-describedby={`${prefix}-${field}-description`}
                  {...register(field, { valueAsNumber: true })}
                />
              ) : (
                <Skeleton className="h-9 w-full" />
              )}
              <p
                id={`${prefix}-${field}-description`}
                className="text-xs text-muted-foreground"
              >
                {t(`events.settings.${label}Description`)}
              </p>
            </div>
          ))}
        </div>
      </BandSection>
    </div>
  );
}
