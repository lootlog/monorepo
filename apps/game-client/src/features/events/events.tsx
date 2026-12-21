import { useEventPreferences, alertMode } from "./event-preferences";
import { useWindowsStore } from "@/store/windows.store";

import { EventWindows } from "./event-windows";

export const Events = () => {
  const open = useWindowsStore((state) => state.events.open);

  const { values } = useEventPreferences();

  const subscribed = values.subscriptions.some(
    (targetRef) => alertMode(values, targetRef) !== "muted",
  );

  return open || subscribed ? <EventWindows open={open} /> : null;
};
