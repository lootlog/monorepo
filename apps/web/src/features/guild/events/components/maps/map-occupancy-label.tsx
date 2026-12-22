import { useTranslation } from "react-i18next";
import { cn } from "cn";
import { getRelativeTime } from "@/utils/date/get-relative-time";
import type { MapOccupancy } from "./map-status";

const STATE_TEXT_CLASS: Record<MapOccupancy["state"], string> = {
  GUARDED: "text-signal-ready",
  CHECKED: "text-signal-timer",
  EMPTY: "text-signal-alert",
  UNKNOWN: "text-muted-foreground",
};

type MapOccupancyLabelProps = {
  occupancy: MapOccupancy;
  now: number;
  signedUp: boolean;
};

export function MapOccupancyLabel({
  occupancy,
  now,
  signedUp,
}: MapOccupancyLabelProps) {
  const { t } = useTranslation();

  const ago = (at: string) =>
    now - Date.parse(at) < 60_000
      ? t("events.occupancy.justNow")
      : getRelativeTime(at, now);

  const describe = () => {
    if (occupancy.state === "GUARDED")
      return t("events.occupancy.present", { name: occupancy.name });

    if (occupancy.state === "CHECKED")
      return t("events.occupancy.visited", {
        name: occupancy.name,
        time: ago(occupancy.at),
      });

    if (occupancy.state === "UNKNOWN") return null;

    if (occupancy.afk)
      return t("events.occupancy.afk", { name: occupancy.afk });

    if (occupancy.at)
      return t("events.occupancy.lastVisit", { time: ago(occupancy.at) });

    return signedUp ? null : t("events.occupancy.noSignups");
  };

  const detail = describe();

  return (
    <span className="min-w-0 text-xs wrap-anywhere">
      <span className={cn("font-medium", STATE_TEXT_CLASS[occupancy.state])}>
        {t(`events.occupancy.${occupancy.state}`)}
      </span>
      {detail && <span className="text-muted-foreground"> · {detail}</span>}
    </span>
  );
}
