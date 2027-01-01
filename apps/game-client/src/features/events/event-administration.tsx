import { useState } from "react";
import { getFixedT } from "@/i18n/translation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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

function windowDraft(
  from: string,
  to: string,
  recovery: boolean,
  now: number,
  previewSignup?: (from: string, to: string) => string | undefined,
) {
  if (!from || !to) return { valid: false };

  const end = Date.parse(to);

  if (!(end > Date.parse(from)) || (recovery && end <= now))
    return { valid: false, notice: recovery ? t("invalidWindow") : undefined };

  return { valid: true, notice: previewSignup?.(from, to) };
}

export function EventAdministration({
  targetRef,
  settlementPolicy,
  access,
  timer,
  now,
  recovery,
  previewSignup,
}: {
  targetRef: EventTargetRef;
  settlementPolicy?: "BOTH" | "EFFORT" | "KILL";
  access: AccessPolicy;
  timer?: EventTimerResponseDto;
  now: number;
  recovery: boolean;
  previewSignup?: (from: string, to: string) => string | undefined;
}) {
  const queryClient = useQueryClient();
  const [chosen, setChosen] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { guildId, eventId, heroId } = targetRef;
  const path = { guildId, eventId, heroId };

  const actions = availableActions(
    access,
    timer,
    settlementPolicy,
    now,
    recovery,
  );

  const action = chosen && actions.includes(chosen) ? chosen : null;

  const draft = windowDraft(from, to, recovery, now, previewSignup);

  const mutation = useMutation({
    mutationFn: (current: Action) => {
      const data = {
        reason: reason.trim(),
        windowId: timer?.windowId ?? undefined,
      };

      if (current === "open")
        return openRespawnWindow(path, {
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
    <div className="ll:flex ll:flex-wrap ll:items-center ll:gap-1.5 ll:border-t ll:border-border ll:pt-1">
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
          <strong className="ll:w-full">{t(action)}</strong>
          {action === "open" ? (
            <>
              <p className="ll:w-full">{t("localWindow")}</p>
              <label className="ll:flex ll:w-full ll:flex-col ll:gap-1">
                {t("from")}
                <Input
                  type="datetime-local"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                />
              </label>
              <label className="ll:flex ll:w-full ll:flex-col ll:gap-1">
                {t("to")}
                <Input
                  type="datetime-local"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                />
              </label>
              {draft.notice && (
                <p role="status" className="ll:w-full">
                  {draft.notice}
                </p>
              )}
            </>
          ) : (
            action !== "clear" && (
              <>
                {action === "reset" && (
                  <p className="ll:w-full">{t("cancelWindowHint")}</p>
                )}
                <Input
                  placeholder={t("reason")}
                  aria-label={t("reason")}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </>
            )
          )}
          <Button
            size="xs"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => {
              setChosen(null);
              setReason("");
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
                ? !draft.valid
                : (action === "reset" || action === "effort") && !reason.trim()
            }
            onClick={() => mutation.mutate(action)}
          >
            {t("confirm")}
          </Button>
          {mutation.isError && (
            <div role="alert" className="ll:w-full ll:text-destructive">
              {t(getEventErrorLabel(mutation.error))}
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
  recovery: boolean,
) {
  const actions: Action[] = [];

  if (access.allows(Capability.LOOTLOG_EVENTS_MANAGE_WINDOWS))
    actions.push(timer?.windowId ? "reset" : "open");

  if (recovery) return actions;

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
