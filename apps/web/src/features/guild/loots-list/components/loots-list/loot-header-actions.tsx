import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { TextLink } from "@lootlog/ui/components/text-link";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { MessageSquare } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LootLikeButton } from "@/features/guild/loots-list/components/loots-list/loot-like-button";
import type { Loot } from "@/lib/loots/loot-types";

const renderLootDetailsLink = (lootId: number) => (
  <Link
    to="."
    resetScroll={false}
    search={(previous) => ({ ...previous, lootId })}
  />
);

export const LootHeaderActions = ({ loot }: { loot: Loot }) => {
  const { t } = useTranslation();
  const { commentsCount, id: lootId } = loot;

  const commentsLabel = t("loots.list.commentsCount", { count: commentsCount });

  return (
    <div className="flex shrink-0 items-center gap-3 @max-[27rem]/entry:gap-2">
      <LootLikeButton loot={loot} />
      <TextLink
        render={renderLootDetailsLink(lootId)}
        aria-label={commentsLabel}
        title={commentsLabel}
        className={cn(
          "inline-flex h-8 items-center gap-1 tabular-nums",
          commentsCount > 0 && "text-foreground",
        )}
      >
        <MessageSquare aria-hidden className="size-3.5 shrink-0" />
        {commentsCount}
      </TextLink>
      <ChevronLink
        render={renderLootDetailsLink(lootId)}
        aria-label={t("loots.list.details")}
        className="group-hover/loot:text-primary @[23rem]/entry:@max-[27rem]/entry:min-w-8 @[23rem]/entry:@max-[27rem]/entry:justify-end"
      >
        <span className="@[23rem]/entry:@max-[27rem]/entry:sr-only">
          {t("loots.list.details")}
        </span>
      </ChevronLink>
    </div>
  );
};
