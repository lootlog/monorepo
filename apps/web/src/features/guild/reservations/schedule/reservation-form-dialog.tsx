import { SuggestedReservationForm } from "./suggested-reservation-form";
import type { ReservationRange } from "./types";
import { IconDrawerHeader } from "@/components/common/icon-drawer-header";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { useIsMobile } from "@lootlog/ui/hooks/use-mobile";
import { Dialog } from "@lootlog/ui/components/dialog";
import { Drawer, DrawerContent } from "@lootlog/ui/components/drawer";
import { CalendarPlus } from "lucide-react";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { useTranslation } from "react-i18next";
import type { ReservationSettings } from "@lootlog/domain/reservations";
import { ReservationForm } from "./reservation-form";

type ReservationFormDialogProps = {
  initialRange: ReservationRange | "nearest" | null;
  onOpenChange: (open: boolean) => void;
  guildId: string;
  spotId: string;
  spotName: string;
  settings: ReservationSettings;
};

export function ReservationFormDialog({
  initialRange,
  onOpenChange,
  guildId,
  spotId,
  spotName,
  settings,
}: ReservationFormDialogProps) {
  const { t } = useTranslation();
  const title = t("reservations.schedule.dialog.title");

  const description = t("reservations.schedule.dialog.description", {
    spot: spotName,
  });

  const isMobile = useIsMobile();

  const open = initialRange !== null;
  const close = () => onOpenChange(false);

  const formProps = {
    guildId,
    spotId,
    settings,
    onCancel: close,
    onSuccess: close,
  };

  const form =
    initialRange === "nearest" ? (
      <SuggestedReservationForm {...formProps} />
    ) : (
      initialRange && (
        <ReservationForm {...formProps} initialRange={initialRange} />
      )
    );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[92dvh] p-0">
          <IconDrawerHeader
            icon={CalendarPlus}
            title={title}
            description={description}
          />
          {form}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ScrollableDialogContent width="lg">
        <IconDialogHeader
          icon={CalendarPlus}
          title={title}
          description={description}
        />
        {form}
      </ScrollableDialogContent>
    </Dialog>
  );
}
