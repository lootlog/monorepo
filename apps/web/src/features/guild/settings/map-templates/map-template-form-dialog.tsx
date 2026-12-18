import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import type { ComponentProps } from "react";
import { Dialog } from "@lootlog/ui/components/dialog";
import { MapTemplateForm } from "./map-template-form";

type Props = ComponentProps<typeof MapTemplateForm> & { open: boolean };

export const MapTemplateFormDialog = ({ open, ...props }: Props) => (
  <Dialog open={open} onOpenChange={props.onOpenChange}>
    <ScrollableDialogContent width="lg">
      <MapTemplateForm
        key={JSON.stringify(props.template ?? null)}
        {...props}
      />
    </ScrollableDialogContent>
  </Dialog>
);
