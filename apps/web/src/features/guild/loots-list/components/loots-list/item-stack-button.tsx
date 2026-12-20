import { ItemStackBadge } from "@/features/guild/loots-list/components/loots-list/item-stack-badge";
import type { Item } from "@/lib/loots/loot-types";
import { DisplayItemRarity } from "@lootlog/domain/item-rarity";
import { ItemImage } from "@lootlog/ui/components/item-image";
import { Check } from "lucide-react";
import type { MouseEvent } from "react";

type ItemStackButtonProps = {
  topItem: Item;
  remainingCount: number;
  isExpanded: boolean;
  isMarkedSelected: boolean;
  onToggle: () => void;
};

export const ItemStackButton = ({
  topItem,
  remainingCount,
  isExpanded,
  isMarkedSelected,
  onToggle,
}: ItemStackButtonProps) => (
  <button
    type="button"
    aria-label={topItem.name}
    aria-expanded={isExpanded}
    onClick={(event: MouseEvent) => {
      event.stopPropagation();
      onToggle();
    }}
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
    {isMarkedSelected ? (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -left-1 -top-1 z-10 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm ring-2 ring-background"
      >
        <Check className="size-2.5" />
      </span>
    ) : null}
  </button>
);
