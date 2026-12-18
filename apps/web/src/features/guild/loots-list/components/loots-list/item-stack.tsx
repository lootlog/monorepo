import { WatchableItemTile } from "@/components/tiles/watchable-item-tile";
import { ItemImage } from "@lootlog/ui/components/item-image";
import { DisplayItemRarity, itemRarityRank } from "@lootlog/domain/item-rarity";
import type { WatchedItemScope } from "@/lib/user-notifications/watched-item-scope";
import type { Item, Loot } from "@/lib/loots/loot-types";
import { cn } from "cn";
import { AnimatePresence } from "framer-motion";
import type { ReactNode, FC } from "react";
import { ItemStackBadge } from "@/features/guild/loots-list/components/loots-list/item-stack-badge";
import { ItemStackExpanded } from "@/features/guild/loots-list/components/loots-list/item-stack-expanded";
import { Check } from "lucide-react";
import { useItemStackExpansion } from "./use-item-stack-expansion";
import type { CatchChances } from "./build-loot-presentation";
import { ItemWithCatchChance } from "./item-with-catch-chance";

const sortByRarity = (items: Item[]): Item[] =>
  [...items].sort(
    (a, b) => itemRarityRank(a.rarity) - itemRarityRank(b.rarity),
  );

export type DecorateLootItem = (item: Item, tile: ReactNode) => ReactNode;

type Props = {
  playerId: Loot["players"][number]["id"];
  items: Item[];
  catchChances: CatchChances;
  watchContext: WatchedItemScope;
  selectedItemNames: string[];
  decorateItem?: DecorateLootItem;
};

export const ItemStack: FC<Props> = ({
  playerId,
  items,
  catchChances,
  watchContext,
  selectedItemNames,
  decorateItem,
}) => {
  const { stackRef, anchorRect, isExpanded, toggleExpansion } =
    useItemStackExpansion(playerId);

  const firstItem = items[0];

  if (!firstItem) return null;

  if (items.length === 1) {
    const tile = (
      <WatchableItemTile
        item={firstItem}
        watchContext={watchContext}
        selectedItemNames={selectedItemNames}
      />
    );

    return (
      <ItemWithCatchChance chance={catchChances.get(firstItem.hid)}>
        {decorateItem ? decorateItem(firstItem, tile) : tile}
      </ItemWithCatchChance>
    );
  }

  const sorted = sortByRarity(items);
  const topItem = sorted[0] ?? firstItem;

  const remainingCount = sorted.length - 1;
  const stackChances = new Set(items.map(({ hid }) => catchChances.get(hid)));

  const stackChance =
    stackChances.size === 1 ? catchChances.get(topItem.hid) : undefined;

  const hasItemFilter = selectedItemNames.length > 0;
  const selectedNames = new Set(selectedItemNames);
  const hasSelectedItem = items.some((item) => selectedNames.has(item.name));

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();

    toggleExpansion();
  };

  const stack = (
    <div
      ref={stackRef}
      className={cn(
        "relative cursor-pointer rounded-lg transition-[opacity,filter] duration-200",
        isExpanded && "z-40",
        hasItemFilter && !hasSelectedItem && "opacity-35 grayscale-[0.45]",
      )}
    >
      <button
        type="button"
        aria-label={topItem.name}
        aria-expanded={isExpanded}
        onClick={handleClick}
        className="relative block rounded-lg focus-visible:outline-2 focus-visible:outline-ring"
      >
        {remainingCount >= 2 && (
          <div className="absolute inset-0 translate-x-[4px] translate-y-[4px] rounded-md border-2 border-muted-foreground/20 bg-muted/40 w-[32px] h-[32px]" />
        )}
        {remainingCount >= 1 && (
          <div className="absolute inset-0 translate-x-[2px] translate-y-[2px] rounded-md border-2 border-muted-foreground/30 bg-muted/60 w-[32px] h-[32px]" />
        )}
        <div className="relative">
          <ItemImage
            rarity={topItem.rarity ?? DisplayItemRarity.COMMON}
            icon={topItem.icon}
          />
        </div>
        <ItemStackBadge count={remainingCount} />
        {hasItemFilter && hasSelectedItem ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-1 -top-1 z-10 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm ring-2 ring-background"
          >
            <Check className="size-2.5" />
          </span>
        ) : null}
      </button>

      <AnimatePresence>
        {isExpanded && anchorRect && (
          <ItemStackExpanded
            decorateItem={decorateItem}
            items={sorted}
            catchChances={catchChances}
            anchorRect={anchorRect}
            watchContext={watchContext}
            selectedItemNames={selectedItemNames}
          />
        )}
      </AnimatePresence>
    </div>
  );

  return (
    <ItemWithCatchChance chance={stackChance}>
      {decorateItem ? decorateItem(topItem, stack) : stack}
    </ItemWithCatchChance>
  );
};
