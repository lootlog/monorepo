import type { CatalogItemDto } from "@lootlog/client/catalog";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { itemIconUrl } from "@lootlog/domain/margonem-cdn";
import { ITEM_RARITY_STYLES } from "@lootlog/ui/lib/item-rarity-colors";
import { resolveItemRarity } from "@lootlog/domain/item-rarity";
import { cn } from "cn";
import { t } from "@/i18n/messages";
import { ITEM_TILE_LABELS } from "@/lib/item-options";

type ItemPageHeaderProps = {
  item: CatalogItemDto;
  level: number;
};

export function ItemPageHeader({ item, level }: ItemPageHeaderProps) {
  const rarity = resolveItemRarity(item.rarity);
  const styles = ITEM_RARITY_STYLES[rarity];
  const typeLabel = item.type ? ITEM_TILE_LABELS.type[item.type] : undefined;

  return (
    <PortalPageHeader
      media={
        <span className="flex size-24 shrink-0 items-center justify-center rounded-lg border border-[color-mix(in_oklab,var(--item-rarity)_45%,var(--border))] bg-[radial-gradient(60%_60%_at_50%_50%,color-mix(in_oklab,var(--item-rarity)_25%,var(--background)),var(--background))]">
          <img
            src={itemIconUrl(item.icon)}
            alt=""
            width={64}
            height={64}
            className="size-16 [image-rendering:pixelated]"
          />
        </span>
      }
      eyebrow={
        <p>
          <span className={cn("font-semibold", styles.label)}>
            {ITEM_TILE_LABELS.rarity[rarity]}
          </span>
          {typeLabel ? (
            <span className="text-muted-foreground"> · {typeLabel}</span>
          ) : null}
          {level > 0 ? (
            <span className="text-muted-foreground tabular-nums">
              {" "}
              · {t("common.levelShort", { level: level })}
            </span>
          ) : null}
        </p>
      }
      title={item.name}
    />
  );
}
