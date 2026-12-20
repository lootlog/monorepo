import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { formatItemHid, parseItemHid } from "@/lib/utils/hid-detection";
import { Button } from "@lootlog/ui/components/button";
import { Command, CommandInput } from "@lootlog/ui/components/command";
import {
  Dialog,
  DialogContent,
  DialogFooter,
} from "@lootlog/ui/components/dialog";
import { Label } from "@lootlog/ui/components/label";
import { Package } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { GuildDocItemCandidateList } from "./guild-doc-item-candidate-list";
import { GuildDocItemIdField } from "./guild-doc-item-id-field";
import type { GuildDocItem } from "./guild-doc-item-node";
import {
  useGuildDocItemCandidates,
  type ItemCandidate,
} from "./use-guild-doc-item-candidates";

type GuildDocItemDialogProps = {
  initialItem: GuildDocItem | null;
  open: boolean;
  onInsert: (item: GuildDocItem) => void;
  onOpenChange: (open: boolean) => void;
};

export const GuildDocItemDialog = ({
  initialItem,
  open,
  onInsert,
  onOpenChange,
}: GuildDocItemDialogProps) => {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [itemIdInput, setItemIdInput] = useState("");
  const [selected, setSelected] = useState<ItemCandidate | null>(null);
  const [wasOpen, setWasOpen] = useState(open);

  if (wasOpen !== open) {
    setWasOpen(open);

    if (open) {
      setSearch("");
      setItemIdInput(initialItem?.itemId ?? "");
      setSelected(null);
    }
  }

  const parsedItemId = parseItemHid(itemIdInput);
  const itemIdInvalid = itemIdInput.trim().length > 0 && !parsedItemId;

  const candidates = useGuildDocItemCandidates({
    initialItem,
    itemHid: parsedItemId,
    search,
  });

  const chosen = selected ?? candidates.loot ?? candidates.current;

  const canSubmit =
    (chosen !== null || parsedItemId !== null) && !itemIdInvalid;

  const handleSearchChange = (value: string) => {
    if (parseItemHid(value)) {
      setItemIdInput(value.trim());
      setSearch("");

      return;
    }

    setSearch(value);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();

    if (!canSubmit) {
      return;
    }

    onInsert({
      snapshot: chosen?.item ?? null,
      itemId: parsedItemId
        ? formatItemHid(parsedItemId.hid, parsedItemId.world)
        : null,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <IconDialogHeader
          icon={Package}
          title={
            initialItem
              ? t("docs.itemDialog.editTitle")
              : t("docs.itemDialog.title")
          }
          description={t("docs.itemDialog.description")}
        />

        <form className="space-y-4 p-5" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="guild-doc-item-search">
              {t("docs.itemDialog.item")}
            </Label>
            <Command
              shouldFilter={false}
              className="rounded-md border border-border bg-transparent"
            >
              <CommandInput
                id="guild-doc-item-search"
                value={search}
                placeholder={t("docs.itemDialog.searchPlaceholder")}
                onValueChange={handleSearchChange}
              />
              <GuildDocItemCandidateList
                candidates={candidates}
                chosenKey={chosen?.key}
                onSelect={setSelected}
              />
            </Command>
          </div>

          <GuildDocItemIdField
            value={itemIdInput}
            invalid={itemIdInvalid}
            onChange={setItemIdInput}
          />

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {initialItem
                ? t("docs.itemDialog.save")
                : t("docs.itemDialog.insert")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
