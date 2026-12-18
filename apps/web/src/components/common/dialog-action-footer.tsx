import { DialogFooter } from "@lootlog/ui/components/dialog";
import type { ReactNode } from "react";
import { Button } from "@lootlog/ui/components/button";

type DialogActionFooterProps = {
  cancelLabel: string;
  confirmDisabled?: boolean;
  confirmForm?: string;
  confirmIcon?: ReactNode;
  confirmLabel: ReactNode;
  confirmType?: "button" | "submit";
  confirmVariant?: "default" | "destructive";
  isPending: boolean;
  onCancel: () => void;
  onConfirm?: () => void;
};

export const DialogActionFooter = ({
  cancelLabel,
  confirmDisabled,
  confirmForm,
  confirmIcon,
  confirmLabel,
  confirmType = "submit",
  confirmVariant,
  isPending,
  onCancel,
  onConfirm,
}: DialogActionFooterProps) => (
  <DialogFooter className="border-t bg-muted/30 px-5 py-3">
    <Button
      type="button"
      variant="outline"
      onClick={onCancel}
      disabled={isPending}
      className="sm:flex-1"
    >
      {cancelLabel}
    </Button>
    <Button
      type={confirmType}
      form={confirmForm}
      loading={isPending}
      variant={confirmVariant}
      disabled={isPending || confirmDisabled}
      icon={confirmIcon}
      onClick={onConfirm}
      className="sm:flex-1"
    >
      {confirmLabel}
    </Button>
  </DialogFooter>
);
