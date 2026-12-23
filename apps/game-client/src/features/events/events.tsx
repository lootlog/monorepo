import { useEventPreferences, alertMode } from "./event-preferences";
import { useWindowOpen } from "@/hooks/ui/use-window-open";

import { EventWindows } from "./event-windows";

export const Events = () => {
  const open = useWindowOpen("events");

  const { values } = useEventPreferences();

  const subscribed = values.subscriptions.some(
    (targetRef) => alertMode(values, targetRef) !== "muted",
  );

  return open || subscribed ? <EventWindows open={open} /> : null;
};
