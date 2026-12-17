import { cn } from "cn";
import { useTranslation } from "react-i18next";
import { getRelativeTime } from "@/utils/date/get-relative-time";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";

type RelativeTimeProps = {
  at: string;
  now: number;
  className?: string;
};

export const RelativeTime = ({ at, now, className }: RelativeTimeProps) => {
  const { t } = useTranslation();
  const date = new Date(at);

  return (
    <time
      className={cn("shrink-0 text-xs text-muted-foreground", className)}
      dateTime={at}
      title={timestampToDate(date)}
    >
      {now - date.getTime() < 60_000
        ? t("statistics.feedJustNow")
        : getRelativeTime(date, now)}
    </time>
  );
};
