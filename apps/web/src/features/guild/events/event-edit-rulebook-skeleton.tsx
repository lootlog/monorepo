import { BandSection } from "@lootlog/ui/components/band-section";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useTranslation } from "react-i18next";

export function EventEditRulebookSkeleton() {
  const { t } = useTranslation();

  return (
    <BandSection id="event-rulebook" title={t("events.rulebook.label")}>
      <Skeleton aria-busy className="h-[360px] w-full" />
    </BandSection>
  );
}
