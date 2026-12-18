import { Dialog } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { useUiLabels } from "@lootlog/ui/components/ui-labels";

export function DialogCloseButton({ label }: { label?: string }) {
  const labels = useUiLabels();

  return (
    <Dialog.Close
      data-slot="dialog-close"
      aria-label={label ?? labels.close}
      className="absolute top-2 right-2 text-muted-foreground"
      render={<Button variant="ghost" size="icon-sm" />}
    >
      <XIcon aria-hidden />
    </Dialog.Close>
  );
}
