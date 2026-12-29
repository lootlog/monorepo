import { EventActivityColumn } from "../shared/event-activity-column";
import type { ReactNode } from "react";
import { StatsSectionColumns } from "@/components/common/stats-section-columns";

interface HeroDetailResponsiveLayoutProps {
  maps: ReactNode;
  participants?: ReactNode;
  sidebar: ReactNode;
}

export const HeroDetailResponsiveLayout = ({
  maps,
  participants,
  sidebar,
}: HeroDetailResponsiveLayoutProps) => (
  <StatsSectionColumns fill className="xl:grid-cols-[minmax(0,1fr)_440px]">
    <div className="min-w-0 max-xl:order-2">{maps}</div>
    <EventActivityColumn
      above={
        participants && (
          <div className="min-w-0 max-xl:order-1">{participants}</div>
        )
      }
    >
      {sidebar}
    </EventActivityColumn>
  </StatsSectionColumns>
);
