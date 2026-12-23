import { Checkbox } from "@/components/ui/checkbox";
import { getFixedT } from "@/i18n/translation";
import { useEventPreferences } from "./event-preferences";

const t = getFixedT("events");

const fields = ["showNames", "showCount", "showTime"] as const;

export function EventDisplayOptions() {
  const { values, update } = useEventPreferences();

  return (
    <details>
      <summary>{t("display")}</summary>
      <div className="ll:mt-1.5 ll:grid ll:grid-cols-2 ll:gap-1.5">
        {fields.map((field) => (
          <label key={field} className="ll:flex ll:items-center ll:gap-1.5">
            <Checkbox
              checked={values[field]}
              onChange={(event) =>
                update({ [field]: event.currentTarget.checked })
              }
            />
            {t(field)}
          </label>
        ))}
      </div>
    </details>
  );
}
