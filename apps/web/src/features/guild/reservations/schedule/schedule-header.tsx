import { HeaderSlotPortal } from "@/components/layout/header-slot-portal";
import { TopBarItemGroup } from "@/components/layout/top-bar-item-group";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  Info,
  Settings,
  WandSparkles,
} from "lucide-react";
import { upperFirst } from "es-toolkit";
import { useTranslation } from "react-i18next";
import type { ReservationSettings } from "@lootlog/domain/reservations";
import { Button } from "@lootlog/ui/components/button";
import { CreateButton } from "@/components/common/create-button";
import {
  TOOLBAR_BUTTON,
  TOOLBAR_ICON_BUTTON,
} from "@/components/common/toolbar-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { cn } from "cn";
import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import { ReservationSettingsInfoDialog } from "./reservation-settings-info-dialog";
import { ScheduleBar } from "./schedule-bar";
import { ScheduleIconButton } from "./schedule-icon-button";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import {
  addDays,
  isSameDay,
  isSameWeek,
  startOfWeek,
} from "@/utils/date/calendar-days";

type ScheduleHeaderProps = {
  date: Date;
  isCompact: boolean;
  settings: ReservationSettings;
  settingsHref?: string;
  canManageReservationSettings: boolean;
  canReserve: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  onFindNearestFreeSlot: () => void;
  onAddReservation: () => void;
};

const compactValue = <Value,>(
  isCompact: boolean,
  compactValue: Value,
  regularValue: Value,
) => (isCompact ? compactValue : regularValue);

const formatWeekRange = (weekStart: Date, weekEnd: Date) => {
  const end = timestampToDate(weekEnd, "dayMonthYearLong");
  const isSameYear = weekStart.getFullYear() === weekEnd.getFullYear();

  if (isSameYear && weekStart.getMonth() === weekEnd.getMonth()) {
    return `${weekStart.getDate()}–${end}`;
  }

  const start = timestampToDate(
    weekStart,
    isSameYear ? "dayMonthLong" : "dayMonthYearLong",
  );

  return `${start} – ${end}`;
};

const getScheduleDateLabels = (date: Date, isCompact: boolean) => {
  const weekStart = startOfWeek(date);
  const weekEnd = addDays(weekStart, 6);

  return {
    label: compactValue(
      isCompact,
      upperFirst(timestampToDate(date, "weekdayDayMonthLong")),
      formatWeekRange(weekStart, weekEnd),
    ),
    shortCompactLabel: timestampToDate(date, "dayMonthShort"),
    compactTitle: compactValue(
      isCompact,
      upperFirst(timestampToDate(date, "weekdayDayMonthYearLong")),
      undefined,
    ),
  };
};

export function ScheduleHeader({
  date,
  isCompact,
  settings,
  settingsHref,
  canManageReservationSettings,
  canReserve,
  onPrevious,
  onNext,
  onToday,
  onFindNearestFreeSlot,
  onAddReservation,
}: ScheduleHeaderProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [infoOpen, setInfoOpen] = useState(false);

  const { label, shortCompactLabel, compactTitle } = getScheduleDateLabels(
    date,
    isCompact,
  );

  const now = new Date(useMinuteTimestamp());

  const showsToday = isCompact ? isSameDay(date, now) : isSameWeek(date, now);

  const todayButton = (
    <Button
      type="button"
      {...(isCompact
        ? TOOLBAR_ICON_BUTTON
        : ({ variant: "outline", size: "sm" } as const))}
      disabled={showsToday}
      onClick={onToday}
      aria-label={t("reservations.schedule.header.today")}
    >
      <CalendarDays />
      {!isCompact && t("reservations.schedule.header.today")}
    </Button>
  );

  const iconButtonSize = compactValue(isCompact, "icon-lg", "icon-sm");

  const addButton = (
    <CreateButton toolbar iconOnly={isCompact} onClick={onAddReservation}>
      {t("reservations.schedule.header.addReservation")}
    </CreateButton>
  );

  const rulesButton = (
    <Button
      type="button"
      aria-label={t("reservations.schedule.header.info")}
      {...TOOLBAR_BUTTON}
      onClick={() => setInfoOpen(true)}
    >
      <Info />
      {t("reservations.schedule.header.rules")}
    </Button>
  );

  const compactActions = (
    <HeaderSlotPortal slot="actions">
      <div
        role="toolbar"
        aria-label={t("reservations.schedule.header.actions")}
        className="flex items-center gap-2"
      >
        <TopBarItemGroup>
          {todayButton}
          {canReserve && (
            <ScheduleIconButton
              label={t("reservations.schedule.header.findNearestSlot")}
              {...TOOLBAR_ICON_BUTTON}
              onClick={onFindNearestFreeSlot}
            >
              <WandSparkles />
            </ScheduleIconButton>
          )}
          {canManageReservationSettings ? (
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
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onClick={() => setInfoOpen(true)}>
                  <Info className="size-4" />
                  {t("reservations.schedule.header.info")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={!settingsHref}
                  onClick={() => settingsHref && navigate({ to: settingsHref })}
                >
                  <Settings className="size-4" />
                  {t("reservations.schedule.header.settings")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <ScheduleIconButton
              label={t("reservations.schedule.header.info")}
              {...TOOLBAR_ICON_BUTTON}
              onClick={() => setInfoOpen(true)}
            >
              <Info />
            </ScheduleIconButton>
          )}
        </TopBarItemGroup>
        {canReserve && addButton}
      </div>
    </HeaderSlotPortal>
  );

  const actionToolbar = (
    <div
      role="toolbar"
      aria-label={t("reservations.schedule.header.actions")}
      className="ml-auto flex items-center gap-2"
    >
      {rulesButton}
      {canManageReservationSettings && (
        <ScheduleIconButton
          label={t("reservations.schedule.header.settings")}
          {...TOOLBAR_ICON_BUTTON}
          disabled={!settingsHref}
          onClick={() => settingsHref && navigate({ to: settingsHref })}
        >
          <Settings />
        </ScheduleIconButton>
      )}
      {canReserve && (
        <>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  {...TOOLBAR_BUTTON}
                  icon=<WandSparkles />
                  aria-label={t("reservations.schedule.header.findNearestSlot")}
                  onClick={onFindNearestFreeSlot}
                />
              }
            >
              <span className="max-xl:sr-only">
                {t("reservations.schedule.header.findNearestSlot")}
              </span>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="xl:hidden">
              {t("reservations.schedule.header.findNearestSlot")}
            </TooltipContent>
          </Tooltip>
          {addButton}
        </>
      )}
    </div>
  );

  const dateLabel = (
    <p
      aria-live="polite"
      className={cn(
        "text-sm font-semibold",
        compactValue(
          isCompact,
          "min-w-0 truncate text-center",
          "ml-2 shrink-0 whitespace-nowrap text-base",
        ),
      )}
      title={compactTitle}
    >
      <span
        className={compactValue(isCompact, "max-[400px]:hidden", undefined)}
      >
        {label}
      </span>
      {isCompact && (
        <span className="hidden max-[400px]:inline">{shortCompactLabel}</span>
      )}
    </p>
  );

  return (
    <>
      {isCompact && compactActions}
      <ScheduleBar isCompact={isCompact}>
        <div
          data-slot="schedule-date-navigation"
          className={cn(
            "items-center gap-1",
            compactValue(
              isCompact,
              "grid w-full min-w-0 grid-cols-[2.5rem_minmax(0,1fr)_2.5rem]",
              "flex min-w-0",
            ),
          )}
        >
          {!isCompact && <div className="mr-1">{todayButton}</div>}
          <ScheduleIconButton
            label={compactValue(
              isCompact,
              t("reservations.schedule.header.previousDay"),
              t("reservations.schedule.header.previousWeek"),
            )}
            size={iconButtonSize}
            onClick={onPrevious}
          >
            <ChevronLeft />
          </ScheduleIconButton>
          {isCompact ? dateLabel : null}
          <ScheduleIconButton
            label={compactValue(
              isCompact,
              t("reservations.schedule.header.nextDay"),
              t("reservations.schedule.header.nextWeek"),
            )}
            size={iconButtonSize}
            onClick={onNext}
          >
            <ChevronRight />
          </ScheduleIconButton>
          {isCompact ? null : dateLabel}
        </div>

        {!isCompact && actionToolbar}
      </ScheduleBar>

      <ReservationSettingsInfoDialog
        open={infoOpen}
        onOpenChange={setInfoOpen}
        settings={settings}
      />
    </>
  );
}
