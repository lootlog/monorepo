import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { Dialog } from "@lootlog/ui/components/dialog";
import { Timer } from "lucide-react";
import {
  OpenRespawnWindowForm,
  type OpenRespawnWindowOptions,
} from "./open-respawn-window-form";

interface OpenRespawnWindowDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  heroName: string;
  onConfirm: (options: OpenRespawnWindowOptions) => Promise<void>;
  isLoading?: boolean;
  canUpdateTimer?: boolean;
  additionalTargets?: { id: string; npcName: string }[];
}

export const OpenRespawnWindowDialog = ({
  open,
  onOpenChange,
  heroName,
  onConfirm,
  isLoading = false,
  canUpdateTimer,
  additionalTargets,
}: OpenRespawnWindowDialogProps) => {
  const { t } = useTranslation();
  const [openedTimes, setOpenedTimes] = useState({ open, count: 0 });

  if (openedTimes.open !== open)
    setOpenedTimes({
      open,
      count: open ? openedTimes.count + 1 : openedTimes.count,
    });

  const handleOpenChange = (isOpen: boolean) => {
    if (isLoading) return;

    onOpenChange(isOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <ScrollableDialogContent>
        <IconDialogHeader
          icon={Timer}
          title={t("events.respawn.openWindow")}
          description={heroName}
        />

        <OpenRespawnWindowForm
          key={openedTimes.count}
          canUpdateTimer={canUpdateTimer}
          additionalTargets={additionalTargets}
          onConfirm={onConfirm}
          onCancel={() => handleOpenChange(false)}
          isLoading={isLoading}
        />
      </ScrollableDialogContent>
    </Dialog>
  );
};
