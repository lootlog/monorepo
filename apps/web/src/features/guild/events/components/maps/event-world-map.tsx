import { useTranslation } from "react-i18next";
import { DisclosureSection } from "@/components/common/disclosure-section";
import {
  EventWorldMapContent,
  heroRoute,
  type EventWorldMapProps,
} from "./event-world-map-content";

export function EventWorldMap(props: EventWorldMapProps) {
  const { t } = useTranslation();
  const mapCount = heroRoute(props.hero).length;

  if (!mapCount) return null;

  return (
    <DisclosureSection
      level="group"
      title={t("events.atlas.title")}
      count={mapCount}
    >
      <EventWorldMapContent {...props} />
    </DisclosureSection>
  );
}
