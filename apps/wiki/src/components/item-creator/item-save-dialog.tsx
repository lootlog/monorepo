import { Save } from "lucide-react";
import { type FormEvent, useId, useState } from "react";
import { Button } from "@lootlog/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@lootlog/ui/components/dialog";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { useTestItems } from "@/hooks/use-test-items";
import { t } from "@/i18n/messages";
import { testItemFolders } from "@/lib/test-items";

type ItemSaveDialogProps = {
  open: boolean;
  name: string;
  folder: string;
  onOpenChange: (open: boolean) => void;
  onSave: (save: { name: string; folder: string }) => void;
};

export function ItemSaveDialog({
  open,
  name,
  folder,
  onOpenChange,
  onSave,
}: ItemSaveDialogProps) {
  const id = useId();
  const folders = testItemFolders(useTestItems());
  const [savedName, setSavedName] = useState(name);
  const [savedFolder, setSavedFolder] = useState(folder);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (savedName.trim() === "") return;

    onSave({ name: savedName.trim(), folder: savedFolder.trim() });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("itemCreator.saveDialogTitle")}</DialogTitle>
          <DialogDescription>
            {t("itemCreator.saveDialogDescription")}
          </DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-name`}>{t("itemCreator.name")}</Label>
            <Input
              id={`${id}-name`}
              value={savedName}
              aria-invalid={savedName.trim() === ""}
              onChange={(event) => setSavedName(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-folder`}>{t("itemCreator.folder")}</Label>
            <Input
              id={`${id}-folder`}
              value={savedFolder}
              list={`${id}-folders`}
              placeholder={t("itemCreator.noFolder")}
              onChange={(event) => setSavedFolder(event.target.value)}
            />
            <datalist id={`${id}-folders`}>
              {folders.map((option) => (
                <option key={option} value={option} />
              ))}
            </datalist>
          </div>
          <DialogFooter>
            <Button
              type="submit"
              disabled={savedName.trim() === ""}
              icon={<Save aria-hidden="true" />}
            >
              {t("itemCreator.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
