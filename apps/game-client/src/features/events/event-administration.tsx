import { useNow } from "@/hooks/ui/use-now";
import { useState } from "react";
import { getFixedT } from "@/i18n/translation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "@lootlog/client/transport";
import type { AccessPolicy } from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import {
  openRespawnWindow,
  closeRespawnWindow,
  resetRespawnWindow,
  clearEventHeroAssignments,
  type EventTimerResponseDto,
} from "@lootlog/client/main";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getEventErrorLabel } from "./event-error-label";
import type { EventTargetRef } from "./event-selection";
import { refreshEvent } from "./use-event-updates";

const t = getFixedT("events");

type Action = "open" | "reset" | "clear" | "close" | "effort";

export function EventAdministration({
  targetRef,
  settlementPolicy,
  access,
  timer,
}: {
  targetRef: EventTargetRef;
  settlementPolicy?: "BOTH" | "EFFORT" | "KILL";
  access: AccessPolicy;
  timer?: EventTimerResponseDto;
}) {
  const queryClient = useQueryClient();
  const [chosen, setChosen] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [first, setFirst] = useState(false);
  const now = useNow(15000);
  const { guildId, eventId, heroId } = targetRef;
  const path = { guildId, eventId, heroId };
  const actions = availableActions(access, timer, settlementPolicy, now);
  const action = chosen && actions.includes(chosen) ? chosen : null;

  const mutation = useMutation({
    mutationFn: (current: Action) => {
      const data = {
        reason: reason.trim(),
        windowId: timer?.windowId ?? undefined,
      };

      if (current === "open")
        return openRespawnWindow(path, {
          isFirst: first,
          minSpawnTime: new Date(from).toISOString(),
          maxSpawnTime: new Date(to).toISOString(),
        });

      if (current === "reset") return resetRespawnWindow(path, data);

      if (current === "clear") return clearEventHeroAssignments(path);

      return closeRespawnWindow(path, {
        ...(data.reason && { reason: data.reason }),
        windowId: data.windowId,
        effortOnly: current === "effort",
      });
    },
    onSuccess: () => {
      setChosen(null);
      setReason("");
    },
    onSettled: async () => {
      await refreshEvent(queryClient, targetRef);
    },
  });

  if (actions.length === 0) return null;

  return (
    <div className="ll:flex ll:flex-wrap ll:gap-1 ll:border-t ll:border-border ll:pt-1">
      {!action ? (
        actions.map((item) => (
          <Button
            key={item}
            size="xs"
            variant="quiet"
            onClick={() => setChosen(item)}
          >
            {t(item)}
          </Button>
        ))
      ) : (
        <>
          <strong>{t(action)}</strong>
          {action === "open" ? (
            <>
              <label>
                <input
                  type="checkbox"
                  checked={first}
                  onChange={(event) => setFirst(event.target.checked)}
                />
                {t("first")}
              </label>
              <label>
                {t("from")}
                <Input
                  type="datetime-local"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                />
              </label>
              <label>
                {t("to")}
                <Input
                  type="datetime-local"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                />
              </label>
            </>
          ) : (
            action !== "clear" && (
              <Input
                placeholder={t("reason")}
                aria-label={t("reason")}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            )
          )}
          <Button
            size="xs"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => {
              setChosen(null);
              mutation.reset();
            }}
          >
            {t("cancel")}
          </Button>
          <Button
            size="xs"
            loading={mutation.isPending}
            disabled={
              action === "open"
                ? !(Date.parse(to) > Date.parse(from))
                : (action === "reset" || action === "effort") && !reason.trim()
            }
            onClick={() => mutation.mutate(action)}
          >
            {t("confirm")}
          </Button>
          {mutation.isError && (
            <div role="alert">
              {t(getEventErrorLabel(getApiErrorMessage(mutation.error)))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function availableActions(
  access: AccessPolicy,
  timer: EventTimerResponseDto | undefined,
  settlementPolicy: "BOTH" | "KILL" | "EFFORT" | undefined,
  now: number,
) {
  const actions: Action[] = [];

  if (access.allows(Capability.LOOTLOG_EVENTS_MANAGE_WINDOWS))
    actions.push(timer?.windowId ? "reset" : "open");

  if (
    timer?.windowId &&
    access.allows(Capability.LOOTLOG_EVENTS_SETTLE_WINDOWS)
  ) {
    if (settlementPolicy !== "EFFORT" && now >= Date.parse(timer.minSpawnTime))
      actions.push("close");

    if (settlementPolicy !== "KILL" && now >= Date.parse(timer.maxSpawnTime))
      actions.push("effort");
  }

  if (access.allows(Capability.LOOTLOG_EVENTS_MANAGE_ASSIGNMENTS))
    actions.push("clear");

  return actions;
}
