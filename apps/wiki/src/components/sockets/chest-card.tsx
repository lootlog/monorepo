import { cn } from "cn";
import { ITEM_ROW_CLASS } from "@/lib/item-list-layout";
import {
  chestComponents,
  type ComponentChest,
} from "@lootlog/domain/item-socket";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { CatalogItemTile } from "@/components/catalog/catalog-item-tile";
import { useSocketItems } from "@/hooks/use-socket-items";
import { t } from "@/i18n/messages";
import { formatChestChance } from "@/lib/chest-chance";
import { SocketItem } from "./socket-item";

export function ChestCard({ chest }: { chest: ComponentChest }) {
  const itemsById = useSocketItems();

  return (
    <article
      data-list-tile
      className={cn(ITEM_ROW_CLASS, "w-full flex-col items-start gap-2.5 py-3")}
    >
      <SocketItem item={itemsById.get(chest.id)} />
      <ul
        aria-label={t("socket.chests.contents")}
        className="flex flex-wrap items-center gap-3"
      >
        {chestComponents(chest).map(({ id, chance }) => {
          const component = itemsById.get(id);

          return (
            <li key={id} className="flex items-center gap-1.5">
              {component ? (
                <CatalogItemTile item={component} />
              ) : (
                <Skeleton className="size-10 rounded-md" />
              )}
              <span className="text-sm font-semibold text-foreground tabular-nums">
                {formatChestChance(chest, chance)}
              </span>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
