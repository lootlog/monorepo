import { Checkbox } from "@/components/ui/checkbox";
import { getFixedT } from "@/i18n/translation";
import { alertMode, useEventPreferences } from "./event-preferences";
import type { EventTargetRef } from "./event-selection";
import { EventSelect } from "./event-select";
import { Button } from "@/components/ui/button";

const t = getFixedT("events");

export function EventAlertOptions({
  targetRef,
  name,
  targets,
}: {
  targetRef: EventTargetRef;
  name: string;
  targets: { id: string; name: string }[];
}) {
  const { values, update } = useEventPreferences();
  const { notifications: rules, subscriptions } = values;

  const isCurrent = (item: EventTargetRef) =>
    item.guildId === targetRef.guildId && item.heroId === targetRef.heroId;

  const subscribed = subscriptions.some(isCurrent);
  const full = !subscribed && subscriptions.length >= 4;
  const key = targetRef.guildId + ":" + targetRef.heroId;

  const items = (["inherit", "muted", "guard", "all"] as const).map((id) => ({
    id,
    name: t(id),
  }));

  return (
    <div className="ll:space-y-2">
      <strong className="ll:block">{name}</strong>
      <label className="ll:flex ll:items-center ll:gap-1.5">
        <Checkbox
          checked={subscribed}
          disabled={full}
          onChange={() =>
            update({
              subscriptions: subscribed
                ? subscriptions.filter((item) => !isCurrent(item))
                : [
                    ...subscriptions,
                    {
                      guildId: targetRef.guildId,
                      eventId: targetRef.eventId,
                      world: targetRef.world,
                      heroId: targetRef.heroId,
                    },
                  ],
              ...(!subscribed &&
                alertMode(values, targetRef) === "muted" && {
                  notifications: { ...rules, [key]: "guard" },
                }),
            })
          }
        />
        {t("backgroundAlerts")}
      </label>
      {subscribed && alertMode(values, targetRef) === "muted" && (
        <div>{t("silenced")}</div>
      )}
      {full && <div>{t("limit")}</div>}
      {(["target", "guild"] as const).map((scope) => {
        const rule = scope === "guild" ? targetRef.guildId : key;

        return (
          <div
            key={rule}
            className="ll:grid ll:grid-cols-[90px_1fr] ll:items-center"
          >
            {t(scope)}
            <EventSelect
              label={t(scope)}
              value={rules?.[rule] ?? "inherit"}
              items={items}
              onChange={(value) => {
                const next = { ...rules };

                if (value === "guard" || value === "all" || value === "muted")
                  next[rule] = value;
                else delete next[rule];
                update({ notifications: next });
              }}
            />
          </div>
        );
      })}
      <label className="ll:flex ll:items-center ll:gap-1.5">
        <Checkbox
          checked={values.alerts}
          onChange={(event) => update({ alerts: event.currentTarget.checked })}
        />
        {t("alerts")}
      </label>
      {subscriptions.some((item) => !isCurrent(item)) && (
        <div className="ll:flex ll:flex-col ll:items-start ll:gap-1">
          <p className="ll:m-0">{t("otherAlerts")}</p>
          {subscriptions
            .filter((item) => !isCurrent(item))
            .map((item, index) => (
              <Button
                key={item.heroId}
                size="xs"
                variant="outline"
                onClick={() =>
                  update({
                    subscriptions: subscriptions.filter(
                      (other) => other !== item,
                    ),
                  })
                }
              >
                {t("removeAlert", {
                  name:
                    (item.guildId === targetRef.guildId
                      ? targets.find((target) => target.id === item.heroId)
                          ?.name
                      : undefined) ?? t("unknownTarget", { number: index + 1 }),
                })}
              </Button>
            ))}
        </div>
      )}
    </div>
  );
}
