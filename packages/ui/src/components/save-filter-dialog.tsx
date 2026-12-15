import { Bookmark } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@lootlog/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@lootlog/ui/components/dialog";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";

type SaveFilterDialogLabels = {
  title: string;
  name: string;
  namePlaceholder: string;
  cancel: string;
  save: string;
};

type SaveFilterDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  labels: SaveFilterDialogLabels;
  suggestedName?: string;
  onSave: (name: string) => void;
};

type SaveFilterFormProps = Omit<SaveFilterDialogProps, "open">;

function SaveFilterForm({
  onOpenChange,
  labels,
  suggestedName = "",
  onSave,
}: SaveFilterFormProps) {
  const [name, setName] = useState(suggestedName);
  const nameId = useId();
  const trimmedName = name.trim();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();

        if (!trimmedName) return;

        onSave(trimmedName);
        onOpenChange(false);
      }}
    >
      <div className="p-4">
        <Label htmlFor={nameId} className="text-sm font-medium">
          {labels.name}
        </Label>
        <Input
          id={nameId}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onFocus={(event) => event.target.select()}
          placeholder={labels.namePlaceholder}
          maxLength={60}
          className="mt-2"
        />
      </div>
      <DialogFooter className="p-4 pt-0">
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
        >
          {labels.cancel}
        </Button>
        <Button type="submit" disabled={!trimmedName}>
          <Bookmark aria-hidden="true" />
          {labels.save}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function SaveFilterDialog({
  open,
  onOpenChange,
  ...formProps
}: SaveFilterDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{formProps.labels.title}</DialogTitle>
        </DialogHeader>
        <SaveFilterForm onOpenChange={onOpenChange} {...formProps} />
      </DialogContent>
    </Dialog>
  );
}
