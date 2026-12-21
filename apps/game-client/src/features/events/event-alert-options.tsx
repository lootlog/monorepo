import { getFixedT } from "@/i18n/translation";
import { useEventPreferences } from "./event-preferences";
import type { EventPin } from "./event-selection";
import { EventSelect } from "./event-select";

const t = getFixedT("events");

export function EventAlertOptions({ pin }: { pin: EventPin }) {
  const { values, update } = useEventPreferences();
  const rules = values.notifications;

  const items = (["inherit", "muted", "guard", "all"] as const).map((id) => ({
    id,
    name: t(id),
  }));

  return (
    <details>
      <summary>{t("notifications")}</summary>
      <small>{t("alertHint")}</small>
      {(["guild", "target"] as const).map((scope) => {
        const key =
          scope === "guild" ? pin.guildId : pin.guildId + ":" + pin.heroId;

        return (
          <div key={key}>
            {t(scope)}
            <EventSelect
              label={t(scope)}
              value={rules?.[key] ?? "inherit"}
              items={items}
              onChange={(value) => {
                const next = { ...rules };

                if (value === "guard" || value === "all" || value === "muted")
                  next[key] = value;
                else delete next[key];
                update({ notifications: next });
              }}
            />
          </div>
        );
      })}
    </details>
  );
}
