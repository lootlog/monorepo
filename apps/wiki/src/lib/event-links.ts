import { linkOptions } from "@tanstack/react-router";
import { itemEventSlug } from "@lootlog/domain/item-events";
import type { FactGroup } from "@/components/article/fact-links";
import { t } from "@/i18n/messages";

export const eventFactGroup = (events: readonly string[]): FactGroup => ({
  id: "events",
  label: t("item.events"),
  links: events.map((event) => ({
    id: event,
    label: event,
    link: linkOptions({
      to: "/events/$eventSlug",
      params: { eventSlug: itemEventSlug(event) },
    }),
  })),
});
