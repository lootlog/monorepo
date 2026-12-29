import { getRelativeTime } from "@/utils/date/get-relative-time";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";

export const BattleTime = ({ createdAt }: { createdAt: string }) => (
  <time
    dateTime={createdAt}
    className="flex shrink-0 flex-col gap-0.5 text-xs leading-tight tabular-nums max-xl:ml-auto max-xl:items-end"
  >
    <span className="font-medium">{getRelativeTime(createdAt)}</span>
    <span className="text-muted-foreground">{timestampToDate(createdAt)}</span>
  </time>
);
