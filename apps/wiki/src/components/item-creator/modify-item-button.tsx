import { Link } from "@tanstack/react-router";
import { PencilRuler } from "lucide-react";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { Button } from "@lootlog/ui/components/button";
import { t } from "@/i18n/messages";
import { isCreatableItem } from "@/lib/test-items";

type ModifyItemButtonProps = {
  item: Pick<CatalogItemDtoOutput, "id" | "type">;
};

export function ModifyItemButton({ item }: ModifyItemButtonProps) {
  if (!isCreatableItem(item)) return null;

  return (
    <Button
      variant="outline"
      size="sm"
      nativeButton={false}
      render={<Link to="/item-creator" search={{ base: item.id }} />}
    >
      <PencilRuler aria-hidden="true" />
      {t("itemCreator.modify")}
    </Button>
  );
}
