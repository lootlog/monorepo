import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { CalendarClock } from "lucide-react";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { useTranslation } from "react-i18next";
import type { MyReservationsResponseDtoItemsItem } from "@lootlog/client/main";
import { Dialog } from "@lootlog/ui/components/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@lootlog/ui/components/drawer";
import { useIsMobile } from "@lootlog/ui/hooks/use-mobile";
import { EditMyReservationForm } from "./edit-my-reservation-form";

type EditMyReservationDialogProps = {
  reservation: MyReservationsResponseDtoItemsItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function EditMyReservationDialog({
  reservation,
  open,
  onOpenChange,
}: EditMyReservationDialogProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const dialogOpen = open && reservation !== null;

  const form = reservation ? (
    <EditMyReservationForm
      key={reservation.id}
      reservation={reservation}
      onCancel={() => onOpenChange(false)}
      onSuccess={() => onOpenChange(false)}
    />
  ) : null;

  if (isMobile) {
    return (
      <Drawer open={dialogOpen} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[92dvh] p-0">
          <DrawerHeader className="border-b text-left">
            <DrawerTitle>{t("reservations.my.editDialogTitle")}</DrawerTitle>
          </DrawerHeader>
          {form}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={dialogOpen} onOpenChange={onOpenChange}>
      <ScrollableDialogContent width="lg" aria-describedby={undefined}>
        <IconDialogHeader
          icon={CalendarClock}
          title={t("reservations.my.editDialogTitle")}
        />
        {form}
      </ScrollableDialogContent>
    </Dialog>
  );
}
