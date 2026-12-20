import { AlertTriangle, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@lootlog/ui/components/alert";
import { Button } from "@lootlog/ui/components/button";
import { StatusDiscordButton } from "./status-discord-button";

export function StatusLoadError({
  isFetching,
  onRetry,
}: {
  isFetching: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();

  return (
    <Alert variant="alert" className="gap-y-2 p-5">
      <AlertTriangle aria-hidden="true" className="size-5" />
      <AlertTitle className="text-base font-semibold text-foreground">
        {t("status.loadErrorTitle")}
      </AlertTitle>
      <AlertDescription>
        <p className="max-w-[65ch] text-sm leading-6 text-muted-foreground">
          {t("status.loadErrorDescription")}
        </p>
      </AlertDescription>
      <div className="col-start-2 mt-2 flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          loading={isFetching}
          icon={<RefreshCw />}
          onClick={onRetry}
        >
          {t("status.retry")}
        </Button>
        <StatusDiscordButton />
      </div>
    </Alert>
  );
}
