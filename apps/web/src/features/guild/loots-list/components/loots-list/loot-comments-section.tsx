import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@lootlog/ui/components/collapsible";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import { ChevronDown, MessageSquare } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { LootCommentForm } from "./loot-comment-form";
import { LootCommentsFeed } from "./loot-comments-feed";
import { useLootComments } from "./use-loot-comments";

export const LootCommentsSection = ({
  lootId,
  commentsCount,
}: {
  lootId: number;
  commentsCount: number;
}) => {
  const { t } = useTranslation();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const comments = useLootComments(lootId, open);
  const count = comments.commentsQuery.data?.length ?? commentsCount;

  return (
    <section
      aria-labelledby={titleId}
      className="shrink-0 border-t border-border"
    >
      <Collapsible open={open} onOpenChange={setOpen}>
        <h2 id={titleId}>
          <CollapsibleTrigger
            render={
              <button
                type="button"
                className={cn(
                  "flex min-h-11 w-full items-center gap-2 py-2 text-left text-sm text-foreground transition-colors hover:bg-primary/5 hover:text-primary aria-expanded:text-primary motion-reduce:transition-none focus-ring-inset",
                  LIST_TILE_INSET_CLASS,
                )}
              />
            }
          >
            <MessageSquare aria-hidden="true" className="size-4 shrink-0" />
            <span className="font-semibold">
              {t("loots.details.comments.title", { count })}
            </span>
            <ChevronDown
              aria-hidden="true"
              className={cn(
                "ml-auto size-4 shrink-0 transition-[rotate] duration-200 ease-emphasized motion-reduce:transition-none",
                open && "rotate-180",
              )}
            />
          </CollapsibleTrigger>
        </h2>
        <CollapsibleContent className="max-h-[clamp(5rem,calc(50dvh-7rem),38dvh)] overflow-y-auto overscroll-contain">
          <LootCommentsFeed comments={comments} />
          <div className={cn("bg-card/20 py-3", LIST_TILE_INSET_CLASS)}>
            <LootCommentForm comments={comments} />
          </div>
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
};
