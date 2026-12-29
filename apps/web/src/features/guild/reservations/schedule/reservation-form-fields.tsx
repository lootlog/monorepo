import { ROUTES } from "@/config/routes";
import { useGetUserTargets } from "@lootlog/client/main";
import type { ReservationSettings } from "@lootlog/domain/reservations";
import { DateTimePicker } from "@lootlog/ui/components/date-time-picker";
import { Label } from "@lootlog/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { TextLink } from "@lootlog/ui/components/text-link";
import { Textarea } from "@lootlog/ui/components/textarea";
import { Link } from "@tanstack/react-router";
import { useId } from "react";
import { useTranslation } from "react-i18next";

import { REMINDER_VALUES, type ReminderValue } from "./reservation-reminder";

type ReservationFormFieldsProps = {
  settings: ReservationSettings;
  startsAt: Date | undefined;
  endsAt: Date | undefined;
  setStartsAt: (date: Date | undefined) => void;
  setEndsAt: (date: Date | undefined) => void;
  comment: string;
  setComment: (comment: string) => void;
  reminder: ReminderValue;
  setReminder: (reminder: ReminderValue) => void;
  minStart: Date;
  maxStart: Date;
};

export function ReservationFormFields({
  settings,
  startsAt,
  endsAt,
  setStartsAt,
  setEndsAt,
  comment,
  setComment,
  reminder,
  setReminder,
  minStart,
  maxStart,
}: ReservationFormFieldsProps) {
  const { t } = useTranslation();
  const startId = useId();
  const endId = useId();
  const commentId = useId();
  const reminderId = useId();
  const targetsQuery = useGetUserTargets();

  const hasActiveDm = Boolean(
    targetsQuery.data?.some(
      (target) => target.targetType === "DM" && target.active && target.canSend,
    ),
  );

  const minEnd = startsAt
    ? new Date(
        startsAt.getTime() + settings.reservationMinDurationMinutes * 60_000,
      )
    : minStart;

  const maxEnd = startsAt
    ? new Date(
        startsAt.getTime() + settings.reservationMaxDurationMinutes * 60_000,
      )
    : maxStart;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
        <div className="min-w-0 space-y-2">
          <Label htmlFor={startId}>
            {t("reservations.schedule.dialog.startDate")}
          </Label>
          <DateTimePicker
            id={startId}
            value={startsAt}
            onChange={setStartsAt}
            min={minStart}
            max={maxStart}
            minuteStep={settings.reservationTimeGranularityMinutes}
            placeholder={t("reservations.schedule.dialog.startDatePlaceholder")}
            timeLabel={t("common.dateTimePicker.time")}
            clearLabel={t("common.dateTimePicker.clear")}
            required
          />
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor={endId}>
            {t("reservations.schedule.dialog.endDate")}
          </Label>
          <DateTimePicker
            id={endId}
            value={endsAt}
            onChange={setEndsAt}
            min={minEnd}
            max={maxEnd}
            minuteStep={settings.reservationTimeGranularityMinutes}
            placeholder={t("reservations.schedule.dialog.endDatePlaceholder")}
            timeLabel={t("common.dateTimePicker.time")}
            clearLabel={t("common.dateTimePicker.clear")}
            required
          />
        </div>
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor={commentId}>
            {t("reservations.schedule.dialog.comment")}
          </Label>
          <span
            id={`${commentId}-count`}
            className="text-xs text-muted-foreground tabular-nums"
          >
            {comment.length}/128
          </span>
        </div>
        <Textarea
          aria-describedby={`${commentId}-count`}
          id={commentId}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          maxLength={128}
          rows={3}
          placeholder={t("reservations.schedule.dialog.commentPlaceholder")}
          className="resize-none"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={reminderId}>
          {t("reservations.schedule.dialog.reminder")}
        </Label>
        <Select
          value={reminder}
          onValueChange={(value) => value && setReminder(value)}
          items={REMINDER_VALUES.map((value) => ({
            value,
            label: t(`reservations.reminders.${value}`),
          }))}
        >
          <SelectTrigger id={reminderId} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {REMINDER_VALUES.map((value) => (
              <SelectItem
                key={value}
                value={value}
                disabled={value !== "none" && !hasActiveDm}
              >
                {t(`reservations.reminders.${value}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!hasActiveDm && targetsQuery.isSuccess && (
          <p className="text-xs text-muted-foreground">
            {t("reservations.schedule.dialog.dmRequired")}{" "}
            <TextLink
              className="underline-offset-4"
              render=<Link to={ROUTES.user.notifications.base} />
            >
              {t("reservations.schedule.dialog.configureDm")}
            </TextLink>
          </p>
        )}
      </div>
    </>
  );
}
