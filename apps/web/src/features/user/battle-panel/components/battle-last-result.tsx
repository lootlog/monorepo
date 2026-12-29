import { BattleResultStatus } from "@/components/battle/battle-result-status";
import type { HeadToHeadRecord } from "@/lib/api/battlelog-types";
import { getRelativeTime } from "@/utils/date/get-relative-time";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import { useTranslation } from "react-i18next";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";

export function BattleLastResult({ record }: { record: HeadToHeadRecord }) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground xl:justify-end">
      <span className="sr-only">
        {t("battlePanel.statistics.columns.lastBattle")}
      </span>
      <BattleResultStatus result={record.lastBattleResult} />
      <Tooltip>
        <TooltipTrigger
          render={
            <time dateTime={record.lastBattleDate}>
              {getRelativeTime(record.lastBattleDate)}
            </time>
          }
        />
        <TooltipContent>
          {timestampToDate(record.lastBattleDate)}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
