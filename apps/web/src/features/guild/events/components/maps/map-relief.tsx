import { useTranslation } from "react-i18next";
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
import { EventSelect } from "../shared/event-select";

export function MapRelief({
  map,
  memberId,
  assigned,
  onConfirm,
}: { onConfirm: () => void } & {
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
    action: "ask" | "cancel" | "accept",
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
      toast.success(
        t(action === "ask" ? "events.relief.sent" : "events.relief.done"),
      );
    } catch {
      toast.error(t("events.relief.error"));
    }

    void invalidateActivityQueries(client, guildId, eventId);
    invalidateMapQueries(client, guildId, eventId, map.id);
  };

  if (!assigned && !offers.length) return null;

  const names = new Map(
    members.data
      ?.filter((person) => !map.assignedMembers.some((m) => m.id === person.id))
      .map((person) => [String(person.id), person.name]),
  );

  const deadline = map.assignedMembers.find(
    (item) => item.id === memberId,
  )?.reconfirmBy;

  return (
    <div className="flex flex-wrap items-end gap-2 px-3 pb-2">
      {deadline && (
        <Button size="sm" onClick={onConfirm}>
          {t("events.relief.confirm", {
            time: new Date(deadline).toLocaleTimeString(),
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
                <EventSelect
                  label={t("events.relief.recipient")}
                  values={["", ...names.keys()]}
                  value={recipient}
                  describe={(id) => names.get(id) ?? t("events.relief.all")}
                  onChange={setRecipient}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setChoosing(false)}
                >
                  {t("common.cancel")}
                </Button>
              </>
            )}
            <Button
              size="sm"
              variant="chip"
              disabled={busy}
              onClick={() => (choosing ? change("ask", "") : setChoosing(true))}
            >
              {t("events.relief.ask")}
            </Button>
          </>
        )
      )}
      {offers.map((request) => (
        <div key={request.id} className="flex gap-2">
          <Button
            variant="chip"
            size="sm"
            disabled={busy}
            onClick={() => change("accept", request.id)}
          >
            {t("events.relief.accept", {
              name: map.assignedMembers.find(
                (member) => member.id === request.memberId,
              )?.name,
            })}
          </Button>
          {request.toMemberId === memberId && (
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => change("cancel", request.id)}
            >
              {t("events.relief.decline")}
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
