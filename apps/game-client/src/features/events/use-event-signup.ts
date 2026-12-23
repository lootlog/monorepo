import {
  useListEvents,
  type EventMapsResponseDto,
  type EventTimerResponseDto,
} from "@lootlog/client/main";
import { getMapAssignmentAvailability } from "@lootlog/domain/event-map-assignment";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { useNowSelector } from "@/hooks/ui/use-now";
import { getFixedT } from "@/i18n/translation";
import { EVENT_ERROR_LABELS } from "./event-error-label";
import type { EventTargetRef } from "./event-selection";

const t = getFixedT("events");

const signupTime = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  hour: "2-digit",
  minute: "2-digit",
});

const signupDate = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

const formatSignupTime = (enabledAt: number, now: number) =>
  (new Date(enabledAt).toDateString() === new Date(now).toDateString()
    ? signupTime
    : signupDate
  ).format(new Date(enabledAt));

export function useEventSignup(
  targetRef: EventTargetRef,
  hero: Pick<EventMapsResponseDto["heroNpcs"][number], "expiryPolicy">,
  timer: EventTimerResponseDto | undefined,
  now: number,
) {
  const { data: events } = useListEvents(
    { guildId: targetRef.guildId },
    { world: targetRef.world },
    { query: { staleTime: Infinity } },
  );

  const event = events?.find((item) => item.id === targetRef.eventId);

  const availabilityAt = (epoch: number) =>
    event?.assignmentTimeoutMinutes !== undefined
      ? getMapAssignmentAvailability({
          assignmentTimeoutMinutes: event.assignmentTimeoutMinutes ?? 5,
          signupOpensAt: event.signupOpensAt,
          unscoredAfterMax: hero.expiryPolicy === "RESTART",
          now: new Date(epoch),
          timer,
        })
      : undefined;

  const status = useNowSelector(
    1000,
    (epoch) => availabilityAt(epoch)?.reason ?? "OPEN",
  );

  const enabledAt =
    status === "TOO_EARLY" ? availabilityAt(now)?.enabledAt : undefined;

  const signupNotice =
    status === "OPEN"
      ? undefined
      : enabledAt
        ? t("signupOpensAt", { at: formatSignupTime(enabledAt, now) })
        : t(EVENT_ERROR_LABELS[status]);

  return { signupNotice, assignmentCap: event?.mapAssignmentCap ?? 0 };
}
