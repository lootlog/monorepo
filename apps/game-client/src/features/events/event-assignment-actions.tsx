import {
  acceptEventRelief,
  cancelEventRelief,
  selfAssignEventMember,
  selfUnassignEventMember,
  type EventMapResponseDto,
} from "@lootlog/client/main";
import { getFixedT } from "@/i18n/translation";
import { Button } from "@/components/ui/button";
import type { EventTargetRef } from "./event-selection";
import { EventMemberPicker } from "./event-member-picker";

const t = getFixedT("events");

export type AssignmentProps = {
  targetRef: EventTargetRef;
  map: EventMapResponseDto;
  requests: NonNullable<EventMapResponseDto["reliefRequests"]>;
  mine: EventMapResponseDto["assignedMembers"][number] | undefined;
  deadline: string | undefined;
  now: number;
  canJoin: boolean;
  signupBlocked: boolean;
  manage: boolean;
  pending: boolean;
  submit: (act: () => Promise<void>) => void;
};

export function EventAssignmentActions({
  targetRef,
  map,
  requests,
  mine,
  deadline,
  now,
  canJoin,
  signupBlocked,
  manage,
  pending,
  submit,
}: AssignmentProps) {
  const params = {
    guildId: targetRef.guildId,
    eventId: targetRef.eventId,
    mapId: map.id,
  };

  const own = mine && requests[0];
  const relief = Boolean(canJoin && mine && !own);

  return (
    <>
      {own && <div>{t("requestSent")}</div>}
      {canJoin &&
        !mine &&
        requests.map((request) => {
          const name = map.assignedMembers.find(
            (item) => item.id === request.memberId,
          )?.name;

          if (!name) return null;

          return (
            <div
              key={request.id}
              className="ll:flex ll:flex-wrap ll:gap-1 ll:items-center ll:justify-between"
            >
              {t("needChange", { name })}
              <Button
                size="xs"
                disabled={pending}
                onClick={() =>
                  submit(() =>
                    acceptEventRelief(params, { requestId: request.id }),
                  )
                }
              >
                {t("take", { name })}
              </Button>
            </div>
          );
        })}
      {canJoin && (
        <div className="ll:flex ll:flex-wrap ll:items-center ll:gap-1">
          {mine?.reconfirmBy && deadline && (
            <Button
              size="xs"
              disabled={pending || Date.parse(mine.reconfirmBy) <= now}
              onClick={() => submit(() => selfAssignEventMember(params))}
            >
              {t("renew", { at: deadline })}
            </Button>
          )}
          {relief && (
            <EventMemberPicker
              map={map}
              targetRef={targetRef}
              relief
              submit={submit}
              pending={pending}
            />
          )}
          {own && (
            <Button
              size="xs"
              variant="outline"
              disabled={pending}
              onClick={() =>
                submit(() => cancelEventRelief(params, { requestId: own.id }))
              }
            >
              {t("cancelRequest")}
            </Button>
          )}
          <Button
            className="ll:text-[11px]"
            variant={mine ? "quiet-destructive" : "outline"}
            size="xs"
            disabled={pending || (!mine && signupBlocked)}
            onClick={() =>
              submit(() =>
                mine
                  ? selfUnassignEventMember(params)
                  : selfAssignEventMember(params),
              )
            }
          >
            {t(mine ? "leave" : "join")}
          </Button>
        </div>
      )}
      {manage && (
        <EventMemberPicker
          map={map}
          targetRef={targetRef}
          relief={false}
          submit={submit}
          pending={pending}
        />
      )}
    </>
  );
}
