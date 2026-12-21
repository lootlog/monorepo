import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useId, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";

const assignmentFields = [
  ["assignmentTimeoutMinutes", "assignmentTimeout"],
  ["participationConfirmationMinutes", "participationConfirmation"],
  ["mapAssignmentCap", "mapAssignmentCap"],
] as const;

type AssignmentField = (typeof assignmentFields)[number][0];

export function EventAssignmentFields({
  input,
}: {
  input?: (field: AssignmentField) => ComponentProps<typeof Input>;
}) {
  const { t } = useTranslation();
  const prefix = useId();

  return (
    <div className="@container/settings">
      <div className="grid gap-4 @[40rem]/settings:grid-cols-3">
        {assignmentFields.map(([field, label]) => (
          <div
            key={field}
            className="grid content-start gap-2 @[40rem]/settings:row-span-3 @[40rem]/settings:grid-rows-subgrid"
          >
            <Label htmlFor={`${prefix}-${field}`}>
              {t(`events.settings.${label}`)}
            </Label>
            {input ? (
              <Input
                type="number"
                className="tabular-nums"
                min={0}
                id={`${prefix}-${field}`}
                aria-describedby={`${prefix}-${field}-description`}
                {...input(field)}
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
    </div>
  );
}
