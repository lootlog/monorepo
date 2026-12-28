import type { Control } from "react-hook-form";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@lootlog/ui/components/form";
import { Input } from "@lootlog/ui/components/input";
import {
  RESERVATION_NUMBER_FIELD_RANGES,
  type ReservationNumberFieldName,
  type ReservationsSettingsFormValues,
} from "./reservations-form.schema";

type ReservationNumberFieldProps = {
  control: Control<ReservationsSettingsFormValues>;
  name: ReservationNumberFieldName;
  label: string;
  description?: string;
};

export const ReservationNumberField = ({
  control,
  name,
  label,
  description,
}: ReservationNumberFieldProps) => {
  const { min, max, step } = RESERVATION_NUMBER_FIELD_RANGES[name];

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl
            render=<Input
              type="number"
              className="tabular-nums"
              min={min}
              max={max}
              step={step}
              {...field}
              value={Number.isNaN(field.value) ? "" : field.value}
              onChange={(event) => field.onChange(event.target.valueAsNumber)}
            />
          />
          {description && (
            <FormDescription className="text-xs">{description}</FormDescription>
          )}
          <FormMessage />
        </FormItem>
      )}
    />
  );
};
