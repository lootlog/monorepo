import labels from "@/i18n/translations/events.json";

export const templatePrefix = labels.wizard.templatePrefix + " ";

export const isEventPublished = (status: string | undefined) =>
  status === undefined || status === "PUBLISHED";

export const isEventTemplate = (event: { status?: string; name?: string }) =>
  event.status === "DRAFT" && !!event.name?.startsWith(templatePrefix);

type EventActivityInput = {
  name?: string;
  startsAt?: string | null;
  endsAt?: string | null;
  createdAt: string;
  status?: string;
};

export type EventStatus =
  | "upcoming"
  | "active"
  | "ended"
  | "template"
  | "draft"
  | "archived";

export const getEventStatusAtTimestamp = (
  event: EventActivityInput,
  currentTimestamp = Date.now(),
): EventStatus => {
  if (isEventTemplate(event)) return "template";

  if (event.status === "DRAFT") return "draft";

  if (event.status === "ARCHIVED") return "archived";
  const eventStartTimestamp = Date.parse(event.startsAt ?? event.createdAt);
  const eventEndTimestamp = event.endsAt ? Date.parse(event.endsAt) : null;

  if (currentTimestamp < eventStartTimestamp) {
    return "upcoming";
  }

  if (eventEndTimestamp !== null && currentTimestamp >= eventEndTimestamp) {
    return "ended";
  }

  return "active";
};

export const EVENT_STATUS_PRESENTATION = {
  template: { labelKey: "events.template", badgeVariant: "outline" },
  draft: { labelKey: "events.draft", badgeVariant: "outline" },
  archived: { labelKey: "events.archived", badgeVariant: "secondary" },
  upcoming: { labelKey: "events.upcoming", badgeVariant: "outline" },
  active: { labelKey: "events.active", badgeVariant: "live" },
  ended: { labelKey: "events.ended", badgeVariant: "secondary" },
} as const satisfies Record<
  EventStatus,
  { labelKey: string; badgeVariant: "outline" | "live" | "secondary" }
>;

export function eventPinLabel(active: boolean, pinned: boolean) {
  if (pinned) return "events.unpinEvent";

  return active ? "events.pinEvent" : null;
}
