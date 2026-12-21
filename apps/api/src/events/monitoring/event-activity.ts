type EventActivityWindow = {
  status?: string;
  startsAt: Date | null;
  endsAt: Date | null;
  createdAt: Date;
};

function getEventEffectiveStartDate(event: EventActivityWindow): Date {
  return event.startsAt ?? event.createdAt;
}

export function isEventActiveAt(
  event: EventActivityWindow,
  referenceTime: Date,
): boolean {
  return (
    (event.status === undefined || event.status === "PUBLISHED") &&
    getEventEffectiveStartDate(event) <= referenceTime &&
    (event.endsAt === null || referenceTime < event.endsAt)
  );
}

export function attachComputedEventActive<T extends EventActivityWindow>(
  event: T,
  referenceTime: Date,
): T & { active: boolean } {
  return {
    ...event,
    active: isEventActiveAt(event, referenceTime),
  };
}

export function compareEventsByActivityAndStart<
  T extends EventActivityWindow & { active: boolean },
>(leftEvent: T, rightEvent: T): number {
  if (leftEvent.active !== rightEvent.active) {
    return Number(rightEvent.active) - Number(leftEvent.active);
  }

  return (
    getEventEffectiveStartDate(rightEvent).getTime() -
    getEventEffectiveStartDate(leftEvent).getTime()
  );
}
