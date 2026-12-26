import { EmptyState } from "@lootlog/ui/components/empty-state";
import { LoadingSlot } from "@/components/common/loading-slot";
import { RetryButton } from "@/components/common/retry-button";
import { CircleAlert, MessageCircle } from "lucide-react";
import { useTranslation } from "react-i18next";

import { LootSingleComment } from "./loot-single-comment";
import type { LootCommentsState } from "./use-loot-comments";

export const LootCommentsFeed = ({
  comments,
}: {
  comments: LootCommentsState;
}) => {
  const { t } = useTranslation();

  const { data, isLoading, isError, isFetching, refetch } =
    comments.commentsQuery;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center px-4 py-5">
        <LoadingSlot size="small" />
      </div>
    );
  }

  if (isError) {
    return (
      <EmptyState
        compact
        icon={CircleAlert}
        title={t("loots.details.comments.error")}

        action={
          <RetryButton onRetry={() => refetch()} isRetrying={isFetching} />
        }
      />
    );
  }

  if (!data || data.length === 0) {
    return (
      <EmptyState
        compact
        scene="history"
        icon={MessageCircle}
        title={t("loots.details.comments.empty")}
      />
    );
  }

  return (
    <ul className="m-0 p-0">
      {data.map((comment) => (
        <LootSingleComment key={comment.id} comment={comment} />
      ))}
    </ul>
  );
};
