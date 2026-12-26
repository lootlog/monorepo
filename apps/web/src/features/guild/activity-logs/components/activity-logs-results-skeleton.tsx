import {
  FILTERED_TABLE_HEADER_CLASS,
  RESULTS_TABLE_MEDIA_QUERY,
} from "@/components/common/page-sticky-table-header";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@lootlog/ui/components/table";
import { useMediaQuery } from "usehooks-ts";
import { ACTIVITY_LOGS_PAGE_LIMIT } from "../activity-logs.queries";
import { ActivityLogsMobileListSkeleton } from "./activity-logs-mobile-list-skeleton";
import { ActivityLogsTableLayout } from "./activity-logs-table-layout";

const columns = ["member", "event", "player", "source", "time", "details"];

export const ActivityLogsResultsSkeleton = () => {
  const usesTable = useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);

  if (!usesTable)
    return <ActivityLogsMobileListSkeleton rows={ACTIVITY_LOGS_PAGE_LIMIT} />;

  return (
    <div aria-hidden="true">
      <ActivityLogsTableLayout>
        <TableHeader className={FILTERED_TABLE_HEADER_CLASS}>
          <TableRow>
            {columns.map((column) => (
              <TableHead key={column}>
                {column !== "details" && (
                  <Skeleton className="h-3 w-16 max-w-full" />
                )}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: ACTIVITY_LOGS_PAGE_LIMIT }, (_, index) => (
            <TableRow key={index} className="h-14">
              <TableCell>
                <div className="flex items-center gap-2">
                  <Skeleton className="size-7 rounded-full" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-3">
                  <Skeleton className="size-8 rounded-lg" />
                  <Skeleton className="h-3.5 w-20" />
                </div>
              </TableCell>
              <TableCell>
                <Skeleton className="h-3.5 w-28 max-w-full" />
                <Skeleton className="mt-1 h-3 w-16 max-w-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-5 w-16 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-3 w-16" />
                <Skeleton className="mt-1 h-3 w-16" />
              </TableCell>
              <TableCell>
                <Skeleton className="size-8 rounded-md" />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </ActivityLogsTableLayout>
    </div>
  );
};
