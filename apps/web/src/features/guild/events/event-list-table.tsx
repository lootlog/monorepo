import { useTranslation } from "react-i18next";
import { upperFirst } from "es-toolkit";
import type { EventListItemResponseDto } from "@lootlog/client/main";
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from "@lootlog/ui/components/table";
import { WORKSPACE_LIST_TITLE_CLASS } from "@lootlog/ui/lib/list-tile";
import { Badge } from "@lootlog/ui/components/badge";
import { FILTERED_TABLE_HEADER_CLASS } from "@/components/common/page-sticky-table-header";
import { TableRowLinkCell } from "@/components/common/table-row-link-cell";
import { EventListDelete } from "./event-list-delete";
import {
  EVENT_STATUS_PRESENTATION,
  getEventStatusAtTimestamp,
} from "./utils/event-activity";
import { formatDateRange } from "./utils/format-date";

type EventListTableProps = {
  events: EventListItemResponseDto[];
  guildId: string;
  now: number;
  onDelete?: (event: EventListItemResponseDto) => void;
};

export function EventListTable({
  events,
  guildId,
  now,
  onDelete,
}: EventListTableProps) {
  const { t } = useTranslation();

  return (
    <Table
      className="table-fixed border-b"
      aria-label={t("events.list.others")}
    >
      <TableHeader className={FILTERED_TABLE_HEADER_CLASS}>
        <TableRow className="hover:bg-transparent">
          <TableHead>{t("events.list.name")}</TableHead>
          <TableHead className="w-36">{t("events.list.status")}</TableHead>
          <TableHead className="w-36">{t("events.list.world")}</TableHead>
          <TableHead className="w-60">{t("events.list.period")}</TableHead>
          <TableHead className="w-24 text-right">
            {t("events.list.targets")}
          </TableHead>
          {onDelete && (
            <TableHead className="w-16">
              <span className="sr-only">{t("events.kills.actions")}</span>
            </TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {events.map((event) => {
          const { badgeVariant, labelKey } =
            EVENT_STATUS_PRESENTATION[getEventStatusAtTimestamp(event, now)];

          return (
            <TableRow
              key={event.id}
              className="relative h-14 hover:bg-muted/40"
            >
              <TableCell className="py-0 whitespace-normal">
                <TableRowLinkCell
                  link={{
                    to: "/$guildId/events/$eventId",
                    params: { guildId, eventId: event.id },
                  }}
                  primary
                >
                  <span className={WORKSPACE_LIST_TITLE_CLASS}>
                    {event.name}
                  </span>
                </TableRowLinkCell>
              </TableCell>
              <TableCell>
                <Badge variant={badgeVariant} size="sm">
                  {t(labelKey)}
                </Badge>
              </TableCell>
              <TableCell className="whitespace-normal wrap-anywhere">
                {upperFirst(event.world)}
              </TableCell>
              <TableCell className="text-muted-foreground tabular-nums whitespace-normal">
                {formatDateRange(
                  new Date(event.startsAt ?? event.createdAt),
                  event.endsAt ? new Date(event.endsAt) : null,
                  t("events.ongoing"),
                )}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {event.heroNpcs.length}
              </TableCell>
              {onDelete && (
                <TableCell className="relative text-right">
                  <EventListDelete
                    name={event.name}
                    onClick={() => onDelete(event)}
                  />
                </TableCell>
              )}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
