import {
  DateTimePicker,
  type DateTimePickerProps,
} from "@lootlog/ui/components/date-time-picker";
import { useTranslation } from "react-i18next";
import { toDateTimeLocalValue } from "../../utils/date-time-local";

type EventDateTimePickerProps = Pick<
  DateTimePickerProps,
  "id" | "aria-invalid" | "aria-describedby" | "required" | "min" | "max"
> & {
  value: string;
  onChange: (value: string) => void;
};

export function EventDateTimePicker({
  value,
  onChange,
  ...props
}: EventDateTimePickerProps) {
  const { t } = useTranslation();

  return (
    <DateTimePicker
      {...props}
      value={value ? new Date(value) : undefined}
      onChange={(date) => onChange(toDateTimeLocalValue(date))}
      placeholder={t("common.dateTimePicker.placeholder")}
      timeLabel={t("common.dateTimePicker.time")}
      clearLabel={t("common.dateTimePicker.clear")}
    />
  );
}
