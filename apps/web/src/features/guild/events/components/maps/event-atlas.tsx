import { useTranslation } from "react-i18next";
import { DisclosureSection } from "@/components/common/disclosure-section";
import { EventAtlasContent, type EventAtlasProps } from "./event-atlas-content";

export function EventAtlas(props: EventAtlasProps) {
  const { t } = useTranslation();

  return (
    <DisclosureSection title={t("events.atlas.overview")}>
      <EventAtlasContent {...props} />
    </DisclosureSection>
  );
}
