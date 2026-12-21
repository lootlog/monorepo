import { useTranslation } from "@/i18n/translation";
import { Button } from "@/components/ui/button";
import { CHAT_GATHERING_ACTION_CLASS } from "../chat.constants";

type ChatGatheringStaleNoticeProps = {
  failed: boolean;
  fetching: boolean;
  onRetry: () => void;
};

export function ChatGatheringStaleNotice({
  failed,
  fetching,
  onRetry,
}: ChatGatheringStaleNoticeProps) {
  const { t } = useTranslation("chat");

  return (
    <div className="ll:flex ll:items-center ll:gap-1 ll:px-1.5">
      <p
        role="status"
        className="ll:m-0 ll:min-w-0 ll:flex-1 ll:text-amber-200"
      >
        {t(failed ? "gatherings.failed" : "gatherings.stale")}
      </p>
      <Button
        size="xs"
        type="button"
        variant="ghost"
        className={CHAT_GATHERING_ACTION_CLASS}
        disabled={fetching}
        onClick={onRetry}
      >
        {t(fetching ? "gatherings.refreshing" : "gatherings.retry")}
      </Button>
    </div>
  );
}
