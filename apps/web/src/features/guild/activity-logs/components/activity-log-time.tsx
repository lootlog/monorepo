import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import { getRelativeTime } from "@/utils/date/get-relative-time";

export function ActivityLogTime({ createdAt }: { createdAt: string }) {
  return (
    <time
      dateTime={createdAt}
      title={getRelativeTime(createdAt)}
      className="flex shrink-0 flex-col gap-0.5 text-right tabular-nums leading-tight xl:text-left"
    >
      <span className="text-sm font-medium">
        {timestampToDate(createdAt, "timeWithSeconds")}
      </span>
      <span className="text-xs text-muted-foreground">
        {timestampToDate(createdAt, "date")}
      </span>
    </time>
  );
}
