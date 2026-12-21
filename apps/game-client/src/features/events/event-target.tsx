import { EventBoard } from "./event-board";
import type { ReactNode } from "react";
import { getFixedT } from "@/i18n/translation";
import { Button } from "@/components/ui/button";
import { EventAlerts } from "./event-alerts";
import { alertMode, useEventPreferences } from "./event-preferences";
import type { EventTargetRef } from "./event-selection";
import { refreshEvent } from "./use-event-updates";
import { useEventTarget } from "./use-event-target";

const t = getFixedT("events");

export function EventTarget({
  targetRef,
  shared,
  guildName,
  connected,
  background = false,
  showManagement = false,
  options,
}: {
  targetRef: EventTargetRef;
  shared: boolean;
  guildName: string;
  connected: boolean;
  background?: boolean;
  showManagement?: boolean;
  options?: ReactNode;
}) {
  const data = useEventTarget(targetRef, shared);

  const {
    failed,
    memberId,
    permissions,
    access,
    enabled,
    hero,
    timer,
    reviews,
    queryClient,
    now,
    pending,
  } = data;

  const { values } = useEventPreferences();

  if (failed || pending || !enabled || !hero) {
    if (background) return null;

    return (
      <div className="ll:min-h-0 ll:overflow-y-auto ll:p-2 ll:space-y-2">
        {options}
        {failed || (!pending && !hero) ? (
          <Button
            size="xs"
            onClick={() => {
              if (permissions.isError) void permissions.refetch();
              else void refreshEvent(queryClient, targetRef);
            }}
          >
            {t(failed ? "error" : "missing")} · {t("retry")}
          </Button>
        ) : (
          t(pending ? "loading" : "noAccess")
        )}
      </div>
    );
  }

  const alerts = alertMode(values, targetRef) !== "muted" && (
    <EventAlerts
      targetRef={targetRef}
      guild={guildName}
      hidden={background || !options}
      hero={hero}
      connected={connected}
      timer={timer}
      reviews={reviews}
      access={access}
      now={now}
      recipientId={memberId}
    />
  );

  if (background) return alerts;

  return (
    <EventBoard
      targetRef={targetRef}
      connected={connected}
      data={data}
      hero={hero}
      options={options}
      showManagement={showManagement}
      alerts={alerts}
    />
  );
}
