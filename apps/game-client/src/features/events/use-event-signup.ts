import {
  useListEvents,
  type EventMapsResponseDto,
  type EventTimerResponseDto,
} from "@lootlog/client/main";
import {
  getMapAssignmentAvailability,
  type MapAssignmentAvailability,
} from "@lootlog/domain/event-map-assignment";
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

  const availabilityAt = (
    epoch: number,
    window:
      | Pick<EventTimerResponseDto, "minSpawnTime" | "maxSpawnTime">
      | undefined = timer,
  ) =>
    event?.assignmentTimeoutMinutes !== undefined
      ? getMapAssignmentAvailability({
          assignmentTimeoutMinutes: event.assignmentTimeoutMinutes ?? 5,
          signupOpensAt: event.signupOpensAt,
          unscoredAfterMax: hero.expiryPolicy === "RESTART",
          now: new Date(epoch),
          timer: window,
        })
      : undefined;

  const status = useNowSelector(
    1000,
    (epoch) => availabilityAt(epoch)?.reason ?? "OPEN",
  );

  const enabledAt =
    status === "TOO_EARLY" ? availabilityAt(now)?.enabledAt : undefined;

  const blockedNotice = (
    reason: NonNullable<MapAssignmentAvailability["reason"]>,
    at: number | null = null,
  ) =>
    at !== null
      ? t("signupOpensAt", { at: formatSignupTime(at, now) })
      : t(EVENT_ERROR_LABELS[reason]);

  const previewSignup = (minSpawnTime: string, maxSpawnTime: string) => {
    const preview = availabilityAt(now, { minSpawnTime, maxSpawnTime });

    if (!preview) return undefined;

    if (preview.allowed) return t("signupImmediate");

    return blockedNotice(preview.reason, preview.enabledAt);
  };

  return {
    signupNotice:
      status === "OPEN" ? undefined : blockedNotice(status, enabledAt),
    status,
    previewSignup,
    assignmentCap: event?.mapAssignmentCap ?? 0,
  };
}
