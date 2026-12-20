import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@lootlog/ui/components/form";
import { Input } from "@lootlog/ui/components/input";
import type { Control, FieldPath, FieldValues } from "react-hook-form";

type NpcLevelFormFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  min: number;
  max: number;
};

export const NpcLevelFormField = <Values extends FieldValues>({
  control,
  name,
  label,
  min,
  max,
}: NpcLevelFormFieldProps<Values>) => (
  <FormField
    control={control}
    name={name}
    render={({ field }) => (
      <FormItem>
        <FormLabel>{label}</FormLabel>
        <FormControl
          render={
            <Input
              {...field}
              type="number"
              inputMode="numeric"
              min={min}
              max={max}
              step={1}
              autoComplete="off"
            />
          }
        />
        <FormMessage />
      </FormItem>
    )}
  />
);
