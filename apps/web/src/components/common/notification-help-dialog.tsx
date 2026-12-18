import { Dialog } from "@lootlog/ui/components/dialog";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { Info, type LucideIcon } from "lucide-react";
import { IconDialogHeader } from "./icon-dialog-header";
import { ScrollableDialogContent } from "./scrollable-dialog-content";

type NotificationHelpDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  sections: { icon: LucideIcon; title: string; description: string }[];
};

export const NotificationHelpDialog = ({
  open,
  onOpenChange,
  title,
  sections,
}: NotificationHelpDialogProps) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <ScrollableDialogContent width="lg">
      <IconDialogHeader icon={Info} title={title} />
      <div className="min-h-0 overflow-y-auto px-4 sm:px-5">
        {sections.map((section) => (
          <SectionCardHeader
            key={section.title}
            {...section}
            className="px-0 py-4 last:border-b-0"
          />
        ))}
      </div>
    </ScrollableDialogContent>
  </Dialog>
);
