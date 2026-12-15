import { cn } from "cn";
import { ITEM_ROW_CLASS } from "@/lib/item-list-layout";
import {
  type SocketBonus,
  symbolRecipe,
  type SymbolTier,
} from "@lootlog/domain/item-socket";
import { CatalogItemTile } from "@/components/catalog/catalog-item-tile";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useSocketItems } from "@/hooks/use-socket-items";
import { t } from "@/i18n/messages";
import { SocketItem } from "./socket-item";
import { SymbolTargetsLink } from "./symbol-targets-link";

type SymbolCardProps = { tier: SymbolTier; bonus: SocketBonus };

export function SymbolCard({ tier, bonus }: SymbolCardProps) {
  const itemsById = useSocketItems();
  const symbolId = tier.symbols[bonus];
  const symbol = itemsById.get(symbolId);

  return (
    <article
      data-list-tile
      className={cn(ITEM_ROW_CLASS, "w-full flex-col items-start gap-2.5 py-3")}
    >
      <SocketItem item={symbol} />
      <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <dl className="text-sm">
          <div>
            <dt className="sr-only">{t("socket.page.components")}</dt>
            <dd>
              <ul className="flex flex-wrap items-center gap-3">
                {symbolRecipe(tier, bonus).map(({ id, count }) => {
                  const component = itemsById.get(id);

                  return (
                    <li key={id} className="flex items-center gap-1.5">
                      {component ? (
                        <CatalogItemTile item={component} />
                      ) : (
                        <Skeleton className="size-10 rounded-md" />
                      )}
                      <span className="font-semibold text-foreground tabular-nums">
                        {t("socket.count", { count })}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </dd>
          </div>
        </dl>
        {symbol ? <SymbolTargetsLink symbolStat={symbol.stat} /> : null}
      </div>
    </article>
  );
}
