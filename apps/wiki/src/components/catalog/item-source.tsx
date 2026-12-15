import { Link } from "@tanstack/react-router";
import { Skull } from "lucide-react";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { TruncatedText } from "@/components/truncated-text";
import { t } from "@/i18n/messages";
import { npcPageParams } from "@/lib/catalog-links";

export function ItemSource({ item }: { item: CatalogItemDtoOutput }) {
  const source =
    item.droppedBy.find(({ retired }) => !retired) ?? item.droppedBy[0];

  if (!source) return null;

  return (
    <span className="flex min-w-0 items-center gap-1">
      <Skull aria-hidden="true" className="size-3.5 shrink-0" />
      <TruncatedText label={`${t("catalog.droppedBy")} ${source.name}`}>
        <span className="sr-only">{t("catalog.droppedBy")} </span>
        <Link
          to="/npcs/$npcSlug"
          params={npcPageParams(source)}
          className="font-medium text-foreground outline-none hover:underline focus-visible:underline"
        >
          {source.name}
        </Link>
      </TruncatedText>
    </span>
  );
}
