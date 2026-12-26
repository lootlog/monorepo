import { DetailBar } from "@/components/common/detail-bar";
import { SkeletonLine } from "@lootlog/ui/components/skeleton-line";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useParams } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { DetailBarFact } from "@/components/common/detail-bar-fact";
import { DetailBarFacts } from "@/components/common/detail-bar-facts";
import { EventPageTabs, type EventTab } from "./event-page-tabs";

const FACT_LABEL_KEYS = [
  "events.header.status",
  "events.header.world",
  "events.header.assignmentTimeout",
  "events.header.dates",
] as const;

export const EventHeaderSkeleton = ({ tab }: { tab?: EventTab }) => {
  const { t } = useTranslation();
  const { guildId, eventId } = useParams({ strict: false });

  return (
    <>
      <DetailBar
        inlineActions
        meta={
          <DetailBarFacts className="gap-y-1.5">
            {FACT_LABEL_KEYS.map((key, index) => (
              <DetailBarFact
                wrap={index > 1 ? "row" : true}
                key={key}
                label={t(key)}
              >
                <SkeletonLine className="h-3.5 w-20" />
              </DetailBarFact>
            ))}
          </DetailBarFacts>
        }
        actions={<Skeleton className="h-9 w-20 rounded-md" />}
      />
      {tab && guildId && eventId && (
        <EventPageTabs guildId={guildId} eventId={eventId} activeId={tab} />
      )}
    </>
  );
};
