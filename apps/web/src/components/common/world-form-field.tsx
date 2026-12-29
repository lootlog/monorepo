import {
  FormControl,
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
import { upperFirst } from "es-toolkit";
import type { Control, FieldPath, FieldValues } from "react-hook-form";

type WorldFormFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  placeholder: string;
  worlds: readonly string[];
};

export const WorldFormField = <Values extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  worlds,
}: WorldFormFieldProps<Values>) => {
  const items = worlds.map((value) => ({ value, label: upperFirst(value) }));

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <Select
            value={field.value || null}
            onValueChange={(value) => field.onChange(value ?? "")}
            items={items}
          >
            <FormControl
              render={
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={placeholder} />
                </SelectTrigger>
              }
            />
            <SelectContent>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};
