import { useNavigate } from "@tanstack/react-router";
import {
  CalendarDays,
  Ellipsis,
  Info,
  Settings,
  WandSparkles,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { TOOLBAR_ICON_BUTTON } from "@/components/common/toolbar-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import { ScheduleIconButton } from "./schedule-icon-button";

type ScheduleHeaderInfoMenuProps = {
  shortcuts?: {
    todayDisabled: boolean;
    onToday: () => void;
    onFindNearestFreeSlot?: () => void;
  };
  canManageReservationSettings: boolean;
  settingsHref: string | undefined;
  onShowInfo: () => void;
};

export const ScheduleHeaderInfoMenu = ({
  shortcuts,
  canManageReservationSettings,
  settingsHref,
  onShowInfo,
}: ScheduleHeaderInfoMenuProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return canManageReservationSettings || shortcuts ? (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            {...TOOLBAR_ICON_BUTTON}
            aria-label={t("reservations.schedule.header.more")}
          >
            <Ellipsis />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-64">
        {shortcuts && (
          <DropdownMenuItem
            disabled={shortcuts.todayDisabled}
            onClick={shortcuts.onToday}
          >
            <CalendarDays />
            {t("reservations.schedule.header.today")}
          </DropdownMenuItem>
        )}
        {shortcuts?.onFindNearestFreeSlot && (
          <DropdownMenuItem onClick={shortcuts.onFindNearestFreeSlot}>
            <WandSparkles />
            {t("reservations.schedule.header.findNearestSlot")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={() => onShowInfo()}>
          <Info className="size-4" />
          {t("reservations.schedule.header.info")}
        </DropdownMenuItem>
        {canManageReservationSettings && (
          <DropdownMenuItem
            disabled={!settingsHref}
            onClick={() => settingsHref && navigate({ to: settingsHref })}
          >
            <Settings className="size-4" />
            {t("reservations.schedule.header.settings")}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  ) : (
    <ScheduleIconButton
      label={t("reservations.schedule.header.info")}
      {...TOOLBAR_ICON_BUTTON}
      onClick={() => onShowInfo()}
    >
      <Info />
    </ScheduleIconButton>
  );
};
