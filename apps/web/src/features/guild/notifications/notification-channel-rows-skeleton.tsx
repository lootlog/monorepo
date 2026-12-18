import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { NotificationRuleRowSkeleton } from "./notification-rule-row-skeleton";

export const NotificationChannelRowsSkeleton = () => (
  <CardListSkeleton rows={4} card={<NotificationRuleRowSkeleton channel />} />
);
