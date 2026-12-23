import { cn } from "cn";
import { useTranslation } from "react-i18next";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import {
  useGetGuildMembers,
  useRequestEventRelief,
  useCancelEventRelief,
  useAcceptEventRelief,
} from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { toast } from "@lootlog/ui/lib/toast";
import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import type { EventMap } from "@/lib/api/event-types";
import { invalidateActivityQueries } from "../../hooks/mutations/invalidate-event-queries";
import { invalidateMapQueries } from "../../hooks/mutations/invalidate-map-queries";
import { formatTimeShort } from "../../utils/format-date";
import { EventSelect } from "../shared/event-select";

const SUCCESS_KEYS = {
  ask: "events.relief.sent",
  cancel: "events.relief.cancelled",
  decline: "events.relief.declined",
  accept: "events.relief.accepted",
} as const;

function recipientOptions(
  members: { id: number; name: string }[] | undefined,
  map: EventMap,
  recipient: string,
  unavailableLabel: string,
) {
  const names = new Map(
    members
      ?.filter((person) => !map.assignedMembers.some((m) => m.id === person.id))
      .map((person) => [String(person.id), person.name]),
  );

  const unavailable = recipient !== "" && !names.has(recipient);

  if (unavailable) names.set(recipient, unavailableLabel);

  return { names, unavailable };
}

export function MapRelief({
  map,
  memberId,
  assigned,
  onConfirm,
  indented,
}: {
  indented: boolean;
  onConfirm: () => void;
  map: EventMap;
  memberId: number;
  assigned: boolean;
}) {
  const { t } = useTranslation();
  const { guildId = "", eventId = "" } = useParams({ strict: false });
  const [choosing, setChoosing] = useState(false);
  const [recipient, setRecipient] = useState("");
  const now = useMinuteTimestamp();

  const members = useGetGuildMembers({ guildId }, undefined, {
    query: { enabled: choosing },
  });

  const client = useQueryClient();
  const ask = useRequestEventRelief();
  const accept = useAcceptEventRelief();
  const cancel = useCancelEventRelief();
  const busy = ask.isPending || accept.isPending || cancel.isPending;
  const pathParams = { guildId, eventId, mapId: map.id };

  const active =
    map.reliefRequests?.filter(
      (request) => Date.parse(request.expiresAt) > now,
    ) ?? [];

  const mine = active.find((request) => request.memberId === memberId);

  const offers = active.filter(
    (request) =>
      !assigned &&
      (request.toMemberId === null || request.toMemberId === memberId),
  );

  const change = async (
    action: keyof typeof SUCCESS_KEYS,
    requestId: string,
  ) => {
    try {
      if (action === "ask")
        await ask.mutateAsync({
          pathParams,
          data: { toMemberId: recipient ? Number(recipient) : undefined },
        });
      else
        await (action === "accept" ? accept : cancel).mutateAsync({
          pathParams,
          data: { requestId },
        });
      setChoosing(false);
      setRecipient("");
      toast.success(t(SUCCESS_KEYS[action]));
    } catch {
      toast.error(t("events.relief.error"));
    }

    void invalidateActivityQueries(client, guildId, eventId);
    invalidateMapQueries(client, guildId, eventId);
  };

  if (!assigned && !offers.length) return null;

  const { names, unavailable } = recipientOptions(
    members.data,
    map,
    recipient,
    t("events.relief.unavailable"),
  );

  const deadline = map.assignedMembers.find(
    (item) => item.id === memberId,
  )?.reconfirmBy;

  return (
    <div
      className={cn(
        "flex flex-wrap items-end gap-2 px-3 pb-2",
        indented && "pl-9",
      )}
    >
      {deadline && (
        <Button size="sm" onClick={onConfirm}>
          {t("events.relief.confirm", {
            time: formatTimeShort(new Date(deadline)),
          })}
        </Button>
      )}
      {mine ? (
        <Button
          variant="chip"
          size="sm"
          disabled={busy}
          onClick={() => change("cancel", mine.id)}
        >
          {t("events.relief.cancel")}
        </Button>
      ) : (
        assigned && (
          <>
            {choosing && (
              <>
                {members.isError && (
                  <QueryErrorNotice
                    className="w-full"
                    message={t("events.maps.membersLoadError")}
                    onRetry={() => void members.refetch()}
                    isRetrying={members.isFetching}
                  />
                )}
                <EventSelect
                  className="flex-1 basis-44"
                  disabled={busy || members.isPending}
                  label={t("events.relief.recipient")}
                  values={["", ...names.keys()]}
                  value={recipient}
                  describe={(id) => names.get(id) ?? t("events.relief.all")}
                  onChange={setRecipient}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    setChoosing(false);
                    setRecipient("");
                  }}
                >
                  {t("common.cancel")}
                </Button>
              </>
            )}
            <Button
              size="sm"
              variant={choosing ? "default" : "outline"}
              loading={ask.isPending}
              disabled={busy || unavailable}
              onClick={() => (choosing ? change("ask", "") : setChoosing(true))}
            >
              {t("events.relief.ask")}
            </Button>
          </>
        )
      )}
      {offers.map((request) => (
        <div key={request.id} className="flex min-w-0 flex-wrap gap-2">
          <Button
            variant="outline"
            className="max-w-full"
            size="sm"
            disabled={busy}
            onClick={() => change("accept", request.id)}
          >
            <span className="truncate">
              {t("events.relief.accept", {
                name: map.assignedMembers.find(
                  (member) => member.id === request.memberId,
                )?.name,
              })}
            </span>
          </Button>
          {request.toMemberId === memberId && (
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => change("decline", request.id)}
            >
              {t("events.relief.decline")}
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
