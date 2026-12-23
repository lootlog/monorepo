import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { Dialog } from "@lootlog/ui/components/dialog";
import { ClipboardCheck } from "lucide-react";
import {
  CloseRespawnWindowForm,
  type CloseRespawnWindowOptions,
  type SettlementWindow,
} from "./close-respawn-window-form";

interface CloseRespawnWindowDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  heroName: string;
  onConfirm: (options: CloseRespawnWindowOptions) => Promise<void>;
  isLoading?: boolean;
  settlementPolicy?: "KILL" | "EFFORT" | "BOTH";
  window?: SettlementWindow;
  canOpen?: boolean;
  isReview?: boolean;
}

export const CloseRespawnWindowDialog = ({
  open,
  onOpenChange,
  heroName,
  onConfirm,
  isLoading = false,
  settlementPolicy = "BOTH",
  window,
  canOpen,
  isReview,
}: CloseRespawnWindowDialogProps) => {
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
          icon={ClipboardCheck}
          title={t("events.respawn.closeWindow")}
          description={heroName}
        />

        <CloseRespawnWindowForm
          settlementPolicy={settlementPolicy}
          key={openedTimes.count}
          window={window}
          canOpen={canOpen}
          isReview={isReview}
          onConfirm={onConfirm}
          onCancel={() => handleOpenChange(false)}
          isLoading={isLoading}
        />
      </ScrollableDialogContent>
    </Dialog>
  );
};
