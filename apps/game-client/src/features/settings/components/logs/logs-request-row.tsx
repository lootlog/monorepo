import { LogsRowActions } from "@/features/settings/components/logs/logs-row-actions";
import { TableCell, TableRow } from "@/components/ui/table";
import {
  LOG_PRE_CLASS_NAME,
  LOG_STATUS_CHIP_BASE_CLASS_NAME,
  LOG_STATUS_CHIP_CLASS_NAMES,
} from "@/features/settings/components/logs/logs.constants";
import {
  formatLogDateTime,
  formatLogTimestamp,
  getStatusLabel,
  stringifyLogValue,
} from "@/features/settings/components/logs/logs.helpers";
import type { LoggedApiRequest } from "@/store/logs.store";
import { cn } from "cn";
import { useState, type FC } from "react";
import { useTranslation } from "@/i18n/translation";

type LogsRequestRowProps = {
  request: LoggedApiRequest;
  onCopy: (request: LoggedApiRequest) => void;
};

export const LogsRequestRow: FC<LogsRequestRowProps> = ({
  request,
  onCopy,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const { t } = useTranslation();

  const toggleOpen = () => {
    setIsOpen((currentIsOpen) => !currentIsOpen);
  };

  return (
    <>
      <TableRow
        className="ll-custom-cursor-pointer"
        data-state={isOpen ? "expanded-detail" : undefined}
        onClick={toggleOpen}
      >
        <TableCell className="ll:font-mono">{request.method}</TableCell>
        <TableCell
          className="ll:w-full ll:max-w-0 ll:truncate ll:font-mono"
          title={request.endpoint}
        >
          {request.endpoint}
        </TableCell>
        <TableCell>
          <span
            className={cn(
              LOG_STATUS_CHIP_BASE_CLASS_NAME,
              LOG_STATUS_CHIP_CLASS_NAMES[request.status],
            )}
            title={getStatusLabel(request.status)}
          >
            {request.statusCode ?? getStatusLabel(request.status)}
          </span>
        </TableCell>
        <TableCell
          className="ll:w-0 ll:tabular-nums ll:text-muted-foreground"
          title={formatLogDateTime(request.createdAt)}
        >
          {formatLogTimestamp(request.createdAt)}
        </TableCell>
        <LogsRowActions
          copyLabel={t("common:actions.copyRequest")}
          toggleLabel={t("settings.logs.toggleRequestDetails")}
          isOpen={isOpen}
          onCopy={() => onCopy(request)}
          onToggle={toggleOpen}
        />
      </TableRow>
      {isOpen ? (
        <TableRow data-state="expanded-detail">
          <TableCell className="ll:whitespace-normal ll:p-2" colSpan={5}>
            <div className="ll:grid ll:gap-2 ll:@min-[448px]/settings:grid-cols-2">
              <div className="ll:flex ll:min-w-0 ll:flex-col ll:gap-1">
                <span className="ll:text-xs ll:font-semibold ll:text-muted-foreground">
                  {t("settings.logs.payload")}
                </span>
                <pre className={LOG_PRE_CLASS_NAME}>
                  {stringifyLogValue(request.payload)}
                </pre>
              </div>
              <div className="ll:flex ll:min-w-0 ll:flex-col ll:gap-1">
                <span className="ll:text-xs ll:font-semibold ll:text-muted-foreground">
                  {t("settings.logs.response")}
                </span>
                <pre className={LOG_PRE_CLASS_NAME}>
                  {stringifyLogValue(request.response)}
                </pre>
              </div>
            </div>
          </TableCell>
        </TableRow>
      ) : null}
    </>
  );
};
