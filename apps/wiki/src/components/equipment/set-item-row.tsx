import type { ReactNode } from "react";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import type { ItemUpgrade } from "@lootlog/domain/item-upgrade";
import { CatalogItemTile } from "@/components/catalog/catalog-item-tile";
import { ItemNameLink } from "@/components/catalog/item-name-link";

type SetItemRowProps = {
  item: CatalogItemDtoOutput;
  upgrade: ItemUpgrade;
  detail: ReactNode;
  children: ReactNode;
};

export function SetItemRow({
  item,
  upgrade,
  detail,
  children,
}: SetItemRowProps) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5 text-sm">
      <div className="flex min-w-0 items-center gap-3">
        <span className="shrink-0">
          <CatalogItemTile item={item} upgrade={upgrade} />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <ItemNameLink item={item} upgrade={upgrade} highlight="" />
          <span className="text-xs text-muted-foreground">{detail}</span>
        </div>
      </div>
      <div className="ml-auto flex min-w-0 items-center text-right">
        {children}
      </div>
    </li>
  );
}
