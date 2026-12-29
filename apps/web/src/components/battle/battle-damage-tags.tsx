import {
  getBattleDamageTags,
  type BattleDamageTagWarrior,
} from "./utils/battle-damage-tag-data";
import { Badge } from "@lootlog/ui/components/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { cn } from "cn";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";

type BattleDamageTagsProps = {
  badgeProps?: ComponentProps<typeof Badge>;
  className?: string;
  opposingTeam: BattleDamageTagWarrior[];
  warrior: BattleDamageTagWarrior;
};

export function BattleDamageTags({
  badgeProps,
  className,
  opposingTeam,
  warrior,
}: BattleDamageTagsProps) {
  const { t } = useTranslation();
  const tags = getBattleDamageTags(warrior, opposingTeam);

  if (tags.length === 0) {
    return null;
  }

  const {
    className: badgeClassName,
    tabIndex: badgeTabIndex,
    ...restBadgeProps
  } = badgeProps ?? {};

  return (
    <div className={cn("flex shrink-0 items-center gap-0.5", className)}>
      {tags.map((tag) => {
        const Icon = tag.icon;
        const damageLabel = t(`battlePanel.list.damageTags.${tag.key}`);

        const tagLabel = tag.isSecondary
          ? t("battlePanel.list.damageTags.secondary", { damage: damageLabel })
          : damageLabel;

        return (
          <Tooltip key={tag.key}>
            <TooltipTrigger
              render={
                <Badge
                  {...restBadgeProps}
                  tabIndex={badgeTabIndex ?? 0}
                  role="img"
                  aria-label={tagLabel}
                  variant="outline"
                  className={cn(
                    "inline-flex items-center justify-center rounded-full p-0 shadow-none",
                    tag.badgeClassName,
                    tag.isSecondary
                      ? "relative -ml-2 size-3.5 min-w-3.5 self-end bg-background"
                      : "size-5 min-w-5",
                    badgeClassName,
                  )}
                >
                  <Icon
                    className={tag.isSecondary ? "size-2.5" : "size-3"}
                    aria-hidden="true"
                  />
                </Badge>
              }
            />
            <TooltipContent>{tagLabel}</TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
