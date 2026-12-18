import type { ComponentProps } from "react";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { Dialog } from "@lootlog/ui/components/dialog";
import { WatchFormDialogContent } from "./watch-item-form-dialog-content";

type Props = ComponentProps<typeof WatchFormDialogContent> & { open: boolean };

export function WatchFormDialog({ open, onOpenChange, ...props }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ScrollableDialogContent width="lg">
        <WatchFormDialogContent {...props} onOpenChange={onOpenChange} />
      </ScrollableDialogContent>
    </Dialog>
  );
}
