import { RetryButton } from "@/components/common/retry-button";
import { ROUTES } from "@/config/routes";
import { Button } from "@lootlog/ui/components/button";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { Link } from "@tanstack/react-router";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";

type NotificationRuleLoadErrorProps = {
  guildId: string | undefined;
  retry: () => void;
  isRetrying: boolean;
};

export const NotificationRuleLoadError = ({
  guildId,
  retry,
  isRetrying,
}: NotificationRuleLoadErrorProps) => {
  const { t } = useTranslation();

  return (
    <div className="p-3">
      <EmptyState
        fill
        icon={AlertCircle}
        title={t("settings.notifications.errors.loadFailed")}
        action={
          <>
            <RetryButton onRetry={retry} isRetrying={isRetrying} />
            <Button
              variant="outline"
              nativeButton={false}
              icon=<ArrowLeft className="size-4" />
              render={
                <Link to={ROUTES.guild.notifications.base(guildId ?? "")} />
              }
            >
              {t("settings.notifications.actions.backToRules")}
            </Button>
          </>
        }
      />
    </div>
  );
};
