import { useWatchableItemActions } from "./use-watchable-item-actions";
import type { ItemTileProps } from "./item-tile";
import { useItemTileLabels } from "./use-item-tile-labels";
import { LootTileMenu } from "./loot-tile-menu";
import { ItemImage } from "@lootlog/ui/components/item-image";
import { ItemTileDetails } from "@lootlog/ui/components/item-tile-details";
import {
  ITEM_RARITY_STYLES,
  ITEM_TOOLTIP_FRAME_CLASS,
} from "@lootlog/ui/lib/item-rarity-colors";
import { DisplayItemRarity } from "@lootlog/domain/item-rarity";
import { itemStatUpgradeLevel } from "@lootlog/domain/item-upgrade";
import type { Item } from "@/lib/loots/loot-types";
import type { WatchedItemScope } from "@/lib/user-notifications/watched-item-scope";
import { wikiItemUrl } from "@lootlog/domain/wiki-links";

import { CopyStatusAnnouncement } from "@/components/common/copy-status-announcement";

import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@lootlog/ui/components/dropdown-menu";

import {
  BookOpen,
  Bell,
  BellOff,
  Check,
  Copy,
  ListFilter,
  Plus,
} from "lucide-react";

import { Button } from "@lootlog/ui/components/button";
import { CopyStateIcon } from "@lootlog/ui/components/copy-state-icon";
import { Spinner } from "@lootlog/ui/components/spinner";
import { cn } from "cn";

type WatchableItemTileProps = Omit<ItemTileProps, "item"> & {
  item: Item;
  watchContext: WatchedItemScope;
  selectedItemNames?: string[];
};

export const WatchableItemTile = ({
  item,
  color,
  shareIndex,
  shareNickname,
  watchContext,
  selectedItemNames = [],
}: WatchableItemTileProps) => {
  const {
    t,
    copyState,
    copiedMessage,
    isAddingThisItem,
    state,
    isQuickAddPending,
    isRemovePending,
    effectiveGuildId,
    isWatchedItemLimitReached,
    watchedItemsLimit,
    isWatchedInScope,
    showAddAction,
    showDmRequired,
    showPending,
    showRemoveAction,
    handleCopyItemId,
    showLootsWithItem,
    handleRemove,
    handleQuickAdd,
    openNotifications,
  } = useWatchableItemActions(item, watchContext);

  const hasItemFilter = selectedItemNames.length > 0;
  const isItemSelected = selectedItemNames.includes(item.name);

  const labels = useItemTileLabels(item.type);
  const rarity = item.rarity ?? DisplayItemRarity.COMMON;

  return (
    <LootTileMenu
      label={item.name}
      detailClassName={cn(
        ITEM_TOOLTIP_FRAME_CLASS,
        "data-[slot=tooltip-content]:overflow-hidden",
        ITEM_RARITY_STYLES[rarity].accent,
      )}
      className={cn(
        "transition-[opacity,filter] duration-200",
        hasItemFilter && !isItemSelected && "opacity-35 grayscale-[0.45]",
      )}
      details={
        <ItemTileDetails
          color={color ?? ""}
          icon={item.icon}
          labels={labels}
          name={item.name}
          rarity={rarity}
          shareNickname={shareNickname}
          stat={item.stat}
          type={item.type ?? ""}
        />
      }
      actions={
        <>
          <DropdownMenuItem
            className="w-full justify-start gap-2"
            closeOnClick={false}
            render=<Button
              variant="ghost"
              icon={
                <CopyStateIcon
                  state={copyState}
                  idleIcon={<Copy className="size-4 text-muted-foreground" />}
                />
              }
            />
            onClick={() => {
              void handleCopyItemId();
            }}
          >
            {t("loots.list.itemActions.copyId")}
          </DropdownMenuItem>
          <CopyStatusAnnouncement
            state={copyState}
            copiedMessage={copiedMessage}
          />
          <DropdownMenuItem
            className="gap-2"
            disabled={!effectiveGuildId}
            onClick={showLootsWithItem}
          >
            <ListFilter className="size-4 text-primary" />
            {t("loots.list.itemActions.showLoots")}
          </DropdownMenuItem>
          <DropdownMenuItem
            render={
              <a
                href={wikiItemUrl(item)}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <BookOpen />
            {t("loots.list.itemActions.showOnWiki")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {showPending ? (
            <DropdownMenuItem disabled className="gap-2">
              <Spinner
                aria-hidden="true"
                className="size-4 text-muted-foreground motion-reduce:animate-none"
              />
              {t("settings.userNotifications.quickAdd.loading")}
            </DropdownMenuItem>
          ) : null}
          {state === "error" ? (
            <>
              <DropdownMenuItem disabled>
                {t("settings.userNotifications.quickAdd.loadError")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={openNotifications}>
                {t("settings.userNotifications.quickAdd.openNotifications")}
              </DropdownMenuItem>
            </>
          ) : null}
          {showDmRequired ? (
            <>
              <DropdownMenuItem disabled>
                {t("settings.userNotifications.quickAdd.dmRequired")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={openNotifications}>
                {t("settings.userNotifications.quickAdd.configureDm")}
              </DropdownMenuItem>
            </>
          ) : null}
          {showRemoveAction ? (
            <>
              <DropdownMenuItem
                className="w-full justify-start gap-2"
                closeOnClick={false}
                disabled={isRemovePending}
                render=<Button
                  variant="ghost"
                  loading={isRemovePending}
                  icon={<BellOff className="size-4 text-muted-foreground" />}
                />
                onClick={() => {
                  void handleRemove();
                }}
              >
                {t("settings.userNotifications.quickAdd.remove")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={openNotifications}>
                {t("settings.userNotifications.quickAdd.openNotifications")}
              </DropdownMenuItem>
            </>
          ) : null}
          {showAddAction ? (
            isWatchedItemLimitReached ? (
              <>
                <DropdownMenuItem disabled>
                  {t("settings.userNotifications.quickAdd.limitReached", {
                    limit: watchedItemsLimit,
                  })}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={openNotifications}>
                  {t("settings.userNotifications.quickAdd.openNotifications")}
                </DropdownMenuItem>
              </>
            ) : (
              <DropdownMenuItem
                className="w-full justify-start gap-2"
                closeOnClick={false}
                disabled={isQuickAddPending || isAddingThisItem}
                render=<Button
                  variant="ghost"
                  loading={isAddingThisItem}
                  icon={<Plus className="size-4 text-muted-foreground" />}
                />
                onClick={() => {
                  void handleQuickAdd();
                }}
              >
                {t("settings.userNotifications.quickAdd.add")}
              </DropdownMenuItem>
            )
          ) : null}
        </>
      }
    >
      <ItemImage
        color={color}
        icon={item.icon}
        rarity={rarity}
        upgradeLevel={itemStatUpgradeLevel(item.stat)}
        shareIndex={shareIndex}
      />
      {hasItemFilter && isItemSelected ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -left-1 -top-1 z-10 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm ring-2 ring-background"
        >
          <Check className="size-2.5" />
        </span>
      ) : null}
      {isWatchedInScope ? (
        <span
          aria-hidden="true"
          title={t("settings.userNotifications.quickAdd.indicatorLabel")}
          className="pointer-events-none absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-signal-ready text-background shadow-sm ring-2 ring-background"
        >
          <Bell className="size-2.5" />
        </span>
      ) : null}
    </LootTileMenu>
  );
};
