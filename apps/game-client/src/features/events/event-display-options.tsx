import { getFixedT } from "@/i18n/translation";
import { useEventPreferences } from "./event-preferences";

const t = getFixedT("events");

const fields = ["showNames", "showCount", "showTime"] as const;

export function EventDisplayOptions() {
  const { values, update } = useEventPreferences();

  return (
    <details>
      <summary>{t("display")}</summary>
      <div className="ll:grid ll:grid-cols-2 ll:gap-1">
        {fields.map((field) => (
          <label key={field} className="ll:flex ll:gap-1 ll:items-center">
            <input
              type="checkbox"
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
