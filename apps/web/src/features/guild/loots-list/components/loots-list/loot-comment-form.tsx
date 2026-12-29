import { Button } from "@lootlog/ui/components/button";
import { Textarea } from "@lootlog/ui/components/textarea";

import { useTranslation } from "react-i18next";
import {
  LOOT_COMMENT_MAX_LENGTH,
  type LootCommentsState,
} from "./use-loot-comments";

export const LootCommentForm = ({
  comments,
}: {
  comments: LootCommentsState;
}) => {
  const { t } = useTranslation();
  const { value, setValue, submit, isPending, isSubmitDisabled } = comments;

  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <Textarea
        className="min-h-16 resize-y scroll-mb-12"
        aria-label={t("loots.details.comments.submit")}
        placeholder={t("loots.details.comments.placeholder")}
        maxLength={LOOT_COMMENT_MAX_LENGTH}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onFocus={(event) =>
          event.currentTarget.scrollIntoView({
            block: "center",
            inline: "nearest",
          })
        }
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            submit();
          }
        }}
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs tabular-nums text-muted-foreground">
          {value.length}/{LOOT_COMMENT_MAX_LENGTH}
        </span>
        <Button
          className="text-xs"
          size="sm"
          type="submit"
          disabled={isSubmitDisabled}
          loading={isPending}
        >
          {t("loots.details.comments.submit")}
        </Button>
      </div>
    </form>
  );
};
