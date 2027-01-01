import { WorldFormField } from "@/components/common/world-form-field";
import { NpcLevelFormField } from "@/components/common/npc-level-form-field";
import { DialogForm } from "@/components/common/dialog-form";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import {
  fiveMinutesAgo,
  MANUAL_TIMER_MAX_LEVEL,
  MANUAL_TIMER_MIN_LEVEL,
  MANUAL_TIMER_NPC_TYPES,
  resolveManualTimerNpcType,
} from "@lootlog/domain/manual-timers";
import { DateTimePicker } from "@lootlog/ui/components/date-time-picker";
import { Button } from "@lootlog/ui/components/button";
import { Dialog } from "@lootlog/ui/components/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@lootlog/ui/components/form";
import { Input } from "@lootlog/ui/components/input";
import { LabeledSwitch } from "@lootlog/ui/components/labeled-switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { Clock3 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { TimerNpcNameField } from "./timer-npc-name-field";
import { useTimerAddForm } from "./use-timer-add-form";

const NO_TYPE = "none";

type TimerAddDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export const TimerAddDialog = ({ open, onOpenChange }: TimerAddDialogProps) => {
  const { t } = useTranslation();

  const {
    form,
    asksForWorld,
    worlds,
    npcs,
    hasNpcMaximum,
    usesDates,
    isPending,
    close,
    pickNpc,
    forgetNpc,
    toggleDates,
    submit,
  } = useTimerAddForm(() => onOpenChange(false));

  const typeLabel = (type: string) =>
    type === NO_TYPE ? t("timers.add.noType") : t(`npcType.${type}`);

  const renderDuration = (name: "minDuration" | "maxDuration") => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t(`timers.add.${name}`)}</FormLabel>
          <FormControl
            render={
              <Input
                {...field}
                autoComplete="off"
                placeholder={t(`timers.add.${name}Placeholder`)}
              />
            }
          />
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const renderDate = (name: "startDate" | "endDate" | "killedAt") => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <div className="flex items-center justify-between">
            <FormLabel>{t(`timers.add.${name}`)}</FormLabel>
            {name === "killedAt" && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => field.onChange(fiveMinutesAgo().toISOString())}
              >
                {t("timers.add.fiveMinutesAgo")}
              </Button>
            )}
          </div>
          <FormControl
            render=<DateTimePicker
              value={field.value ? new Date(field.value) : undefined}
              onChange={(date) => field.onChange(date?.toISOString() ?? "")}
              placeholder={t("common.dateTimePicker.placeholder")}
              timeLabel={t("common.dateTimePicker.time")}
              clearLabel={t("common.dateTimePicker.clear")}
              className="w-full"
            />
          />
          {name === "endDate" && hasNpcMaximum && !field.value && (
            <p className="text-sm text-muted-foreground">
              {t("timers.add.endDateHint")}
            </p>
          )}
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (isPending) return;

        if (nextOpen) onOpenChange(true);
        else close();
      }}
    >
      <ScrollableDialogContent>
        <IconDialogHeader
          icon={Clock3}
          title={t("timers.add.title")}
          description={t("timers.add.description")}
        />
        <Form {...form}>
          <DialogForm
            cancelLabel={t("common.cancel")}
            confirmLabel={t("timers.add.submit")}
            isPending={isPending}
            onCancel={close}
            noValidate
            onSubmit={submit}
          >
            {asksForWorld && (
              <WorldFormField
                control={form.control}
                name="world"
                label={t("timers.add.world")}
                placeholder={t("timers.add.worldPlaceholder")}
                worlds={worlds}
              />
            )}

            <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("timers.add.name")}</FormLabel>
                    <FormControl
                      render={
                        <TimerNpcNameField
                          value={field.value}
                          npcs={npcs}
                          suggestionsLabel={t("timers.add.suggestions")}
                          placeholder={t("timers.add.namePlaceholder")}
                          onBlur={field.onBlur}
                          onChange={(name) => {
                            field.onChange(name);
                            forgetNpc();
                          }}
                          onPickNpc={pickNpc}
                        />
                      }
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
              <NpcLevelFormField
                control={form.control}
                name="lvl"
                label={t("timers.add.level")}
                min={MANUAL_TIMER_MIN_LEVEL}
                max={MANUAL_TIMER_MAX_LEVEL}
              />
              <p className="col-span-2 -mt-1 text-sm text-muted-foreground">
                {t("timers.add.nameHint")}
              </p>
            </div>

            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("timers.add.type")}</FormLabel>
                  <Select<string>
                    value={field.value || NO_TYPE}
                    onValueChange={(value) =>
                      field.onChange(resolveManualTimerNpcType(value))
                    }
                    items={[NO_TYPE, ...MANUAL_TIMER_NPC_TYPES].map(
                      (value) => ({ value, label: typeLabel(value) }),
                    )}
                  >
                    <FormControl
                      render={
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      }
                    />
                    <SelectContent>
                      {[NO_TYPE, ...MANUAL_TIMER_NPC_TYPES].map((value) => (
                        <SelectItem key={value} value={value}>
                          {typeLabel(value)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />

            <LabeledSwitch
              label={t("timers.add.customDates")}
              checked={usesDates}
              onChange={toggleDates}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {usesDates ? (
                <>
                  {renderDate("startDate")}
                  {renderDate("endDate")}
                </>
              ) : (
                <>
                  {renderDuration("minDuration")}
                  {renderDuration("maxDuration")}
                </>
              )}
            </div>
            {!usesDates && renderDate("killedAt")}
          </DialogForm>
        </Form>
      </ScrollableDialogContent>
    </Dialog>
  );
};
