import { itemStatUpgradeLevel } from "@lootlog/domain/item-upgrade";
import { ItemImage } from "@lootlog/ui/components/item-image";
import { DisplayItemRarity } from "@lootlog/domain/item-rarity";
import type { ItemDisplayValue } from "@lootlog/ui/components/item-stat-utils";
import { ItemTileDetails } from "@lootlog/ui/components/item-tile-details";
import { ItemStatDiffValue } from "@lootlog/ui/components/item-stat-diff-value";
import { ItemStatLine } from "@lootlog/ui/components/item-stat-line";
import { ItemStatLostSection } from "@lootlog/ui/components/item-stat-lost-section";
import { diffItemStats } from "@lootlog/ui/lib/item-stat-diff";
import { ITEM_RARITY_STYLES } from "@lootlog/ui/lib/item-rarity-colors";
import { useSharedTooltip } from "@lootlog/ui/components/shared-tooltip-provider";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "cn";
import type {
  FC,
  FocusEvent,
  MouseEvent,
  ReactElement,
  ReactNode,
} from "react";

type GameItem = {
  icon: string;
  name: string;
  rarity?: DisplayItemRarity | null;
  stat: string;
  type?: string | null;
};

export type ItemTileLabels = {
  obtainedBy?: string;
  rarity: Record<string, string>;
  type: Record<string, string>;
  upgradeLevel: string;
};

type ItemTileComparison = {
  item: GameItem;
  label: string;
  lostLabel: string;
};

export type ItemTileProps = {
  color?: string;
  comparison?: ItemTileComparison;
  item: GameItem;
  labels: ItemTileLabels;
  render?: ReactElement;
  renderStat?: (displayValue: ItemDisplayValue) => ReactNode;
  shareIndex?: number;
  shareNickname?: string;
};

const TOOLTIP_FRAME_CLASS_NAME =
  "w-80 overflow-hidden rounded-xl border-[color-mix(in_oklab,var(--item-rarity)_40%,var(--border))] bg-popover/95 text-left text-wrap backdrop-blur-md";

// oxlint-disable-next-line react-doctor/control-has-associated-label -- Base UI merges this element into the tooltip trigger, which supplies the tile image and its accessible name
const DEFAULT_RENDER = <button type="button" />;

const renderItemStatLine = (displayValue: ItemDisplayValue) => (
  <ItemStatLine displayValue={displayValue} />
);

export const ItemTile: FC<ItemTileProps> = ({
  color = "",
  comparison,
  item: { icon, name, rarity, stat, type },
  labels,
  render = DEFAULT_RENDER,
  renderStat = renderItemStatLine,
  shareIndex,
  shareNickname,
}) => {
  const sharedTooltip = useSharedTooltip();
  const normalizedRarity = rarity ?? DisplayItemRarity.COMMON;
  const triggerClassName = "w-fit appearance-none border-0 bg-transparent p-0";

  const tooltipBorderClassName = comparison
    ? "w-fit border-0 bg-transparent p-0 text-left text-wrap"
    : cn(
        TOOLTIP_FRAME_CLASS_NAME,
        "p-0",
        ITEM_RARITY_STYLES[normalizedRarity].accent,
      );

  const itemImage = (
    <ItemImage
      color={color}
      icon={icon}
      rarity={normalizedRarity}
      shareIndex={shareIndex}
      upgradeLevel={itemStatUpgradeLevel(stat)}
    />
  );

  const statDiff = comparison
    ? diffItemStats(stat, comparison.item.stat)
    : undefined;

  const renderComparedStat = (displayValue: ItemDisplayValue) => {
    const diff = statDiff?.changes.get(displayValue.key ?? "");

    return diff ? (
      <>
        {renderStat(displayValue)} <ItemStatDiffValue diff={diff} />
      </>
    ) : (
      renderStat(displayValue)
    );
  };

  const details = (
    <ItemTileDetails
      color={color}
      icon={icon}
      labels={labels}
      name={name}
      rarity={normalizedRarity}
      renderStat={renderComparedStat}
      shareNickname={shareNickname}
      stat={stat}
      type={type ?? ""}
    >
      {comparison && statDiff ? (
        <ItemStatLostSection
          label={comparison.lostLabel}
          values={statDiff.lost}
        />
      ) : null}
    </ItemTileDetails>
  );

  const comparedRarity = comparison?.item.rarity ?? DisplayItemRarity.COMMON;

  const tooltipAlign = comparison ? "start" : undefined;

  const tooltipContent = comparison ? (
    <div className="flex flex-col items-start gap-2 sm:flex-row">
      <div
        className={cn(
          TOOLTIP_FRAME_CLASS_NAME,
          "border",
          ITEM_RARITY_STYLES[normalizedRarity].accent,
        )}
      >
        {details}
      </div>
      <div
        className={cn(
          TOOLTIP_FRAME_CLASS_NAME,
          "border",
          ITEM_RARITY_STYLES[comparedRarity].accent,
        )}
      >
        <p className="border-b border-border bg-muted/30 px-3 py-1.5 text-xs font-medium text-muted-foreground">
          {comparison.label}
        </p>
        <ItemTileDetails
          color=""
          icon={comparison.item.icon}
          labels={labels}
          name={comparison.item.name}
          rarity={comparedRarity}
          stat={comparison.item.stat}
          type={comparison.item.type ?? ""}
        />
      </div>
    </div>
  ) : (
    details
  );

  const showSharedTooltip = (currentTarget: HTMLElement) =>
    sharedTooltip?.showTooltip(
      tooltipContent,
      currentTarget.getBoundingClientRect(),
      {
        align: tooltipAlign,
        contentClassName: tooltipBorderClassName,
        triggerElement: currentTarget,
      },
    );

  const sharedTrigger = useRender({
    render,
    props: {
      "aria-label": name,
      className: triggerClassName,
      children: itemImage,
      onBlur: sharedTooltip?.hideTooltip,
      onFocus: ({ currentTarget }: FocusEvent<HTMLElement>) =>
        showSharedTooltip(currentTarget),
      onMouseEnter: ({ currentTarget }: MouseEvent<HTMLElement>) =>
        showSharedTooltip(currentTarget),
      onMouseLeave: sharedTooltip?.hideTooltip,
    },
  });

  if (sharedTooltip) return sharedTrigger;

  return (
    <TooltipProvider delay={100}>
      <Tooltip>
        <TooltipTrigger
          render={render}
          aria-label={name}
          className={triggerClassName}
        >
          {itemImage}
        </TooltipTrigger>
        <TooltipContent align={tooltipAlign} className={tooltipBorderClassName}>
          {tooltipContent}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
