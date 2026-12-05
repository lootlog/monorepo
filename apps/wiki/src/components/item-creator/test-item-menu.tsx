import { useState } from "react";
import { MoreHorizontal, Shirt, Swords, Trash2 } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import type { TestItemEquip } from "@/hooks/use-equip-test-item";
import { t } from "@/i18n/messages";
import { useTestItemStore } from "@/lib/test-item-store";
import type { TestItem } from "@/lib/test-items";

type TestItemMenuProps = {
  item: TestItem;
  equip: TestItemEquip;
  onRemoved: () => void;
};

export function TestItemMenu({ item, equip, onRemoved }: TestItemMenuProps) {
  const remove = useTestItemStore((state) => state.remove);
  const [isConfirming, setConfirming] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label={t("itemCreator.more", { name: item.name })}
            />
          }
        >
          <MoreHorizontal aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => equip.mine(item)}>
            <Shirt aria-hidden="true" />
            {t("itemCreator.equip")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => void equip.opponent(item)}>
            <Swords aria-hidden="true" />
            {t("itemCreator.equipOpponent")}
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setConfirming(true)}
          >
            <Trash2 aria-hidden="true" />
            {t("itemCreator.removeConfirm")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={isConfirming}
        onOpenChange={setConfirming}
        variant="destructive"
        title={t("itemCreator.removeTitle")}
        description={t("itemCreator.removeDescription", { name: item.name })}
        confirmButtonLabel={t("itemCreator.removeConfirm")}
        cancelButtonLabel={t("itemCreator.cancel")}
        onConfirm={() => {
          remove(item.id);
          onRemoved();
        }}
      />
    </>
  );
}
