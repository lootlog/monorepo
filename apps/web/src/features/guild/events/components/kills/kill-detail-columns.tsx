import { EventActivityColumn } from "../shared/event-activity-column";
import type { ReactNode } from "react";
import { StatsSectionColumns } from "@/components/common/stats-section-columns";

type KillDetailColumnsProps = {
  participants: ReactNode;
  maps: ReactNode;
  rules: ReactNode;
  loots: ReactNode;
};

export const KillDetailColumns = ({
  participants,
  maps,
  rules,
  loots,
}: KillDetailColumnsProps) => (
  <StatsSectionColumns fill className="xl:grid-cols-[minmax(0,1fr)_440px]">
    <div className="min-w-0 max-xl:contents">
      <div className="min-w-0 max-xl:order-1">{participants}</div>
      <div className="min-w-0 max-xl:order-4">{maps}</div>
    </div>
    <EventActivityColumn
      above={<div className="min-w-0 max-xl:order-2">{rules}</div>}
    >
      {loots}
    </EventActivityColumn>
  </StatsSectionColumns>
);
