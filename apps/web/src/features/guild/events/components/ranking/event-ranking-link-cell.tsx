import { TableCellLink } from "@/components/ui/table-cell-link";
import type { EventRanking } from "@/lib/api/event-types";
import { cn } from "cn";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { getRankingMemberName } from "./get-ranking-member-name";

const LINK_COLUMN_IDS = new Set(["position", "member", "kills", "time", "afk"]);

const PRIMARY_LINK_COLUMN_ID = "member";

const RIGHT_ALIGNED_COLUMN_IDS = new Set(["kills", "time", "afk", "points"]);

type EventRankingLinkCellProps = {
  columnId: string;
  ranking: EventRanking;
  guildId: string;
  eventId: string;
  children: ReactNode;
};

export const EventRankingLinkCell = ({
  columnId,
  ranking,
  guildId,
  eventId,
  children,
}: EventRankingLinkCellProps) => {
  const { t } = useTranslation();

  if (!LINK_COLUMN_IDS.has(columnId) || !guildId || !eventId) {
    return children;
  }

  const link = {
    to: "/$guildId/events/$eventId/members/$memberId",
    params: { guildId, eventId, memberId: String(ranking.memberId) },
  } as const;

  if (columnId === PRIMARY_LINK_COLUMN_ID) {
    return (
      <div className="relative flex min-h-14 w-full min-w-0 items-center px-2">
        <TableCellLink
          {...link}
          primary
          label={t("events.ranking.openMemberStats", {
            memberName: getRankingMemberName(ranking, t),
          })}
          className="absolute inset-0 min-h-0 px-0"
        >
          {null}
        </TableCellLink>
        <span className="pointer-events-none relative flex min-w-0">
          <span className="pointer-events-auto inline-flex max-w-full min-w-0">
            {children}
          </span>
        </span>
      </div>
    );
  }

  return (
    <TableCellLink
      {...link}
      primary={false}
      className={cn(
        columnId === "position" && "justify-center",
        RIGHT_ALIGNED_COLUMN_IDS.has(columnId) && "justify-end",
      )}
    >
      {children}
    </TableCellLink>
  );
};
