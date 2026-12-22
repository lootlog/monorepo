import { useTranslation } from "react-i18next";
import type { MapCardProps } from "./map-card";

export function MapCardStatus({
  status,
  eventEnded,
}: Pick<MapCardProps, "status" | "eventEnded">) {
  const { t } = useTranslation();

  return eventEnded ? null : (
    <span className="text-xs">{t(`events.guard.${status}`)}</span>
  );
}
