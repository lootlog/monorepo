import { BandSection } from "@lootlog/ui/components/band-section";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useTranslation } from "react-i18next";

export function EventEditScoringSkeleton() {
  const { t } = useTranslation();

  return (
    <BandSection
      id="event-scoring-mode"
      title={t("events.scoring.mode")}
      trailing={<Skeleton className="h-8 w-32" />}
    >
      <div aria-busy className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-20 rounded-lg" />
        <Skeleton className="h-20 rounded-lg" />
      </div>
    </BandSection>
  );
}
