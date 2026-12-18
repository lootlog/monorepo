import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { DateTimePicker } from "@lootlog/ui/components/date-time-picker";
import { Dialog } from "@lootlog/ui/components/dialog";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { Textarea } from "@lootlog/ui/components/textarea";
import { BookOpenText, Settings, Trophy } from "lucide-react";
import { useId } from "react";
import { Controller } from "react-hook-form";
import { DialogActionFooter } from "@/components/common/dialog-action-footer";
import {
  useEventCreateDialog,
  type EventCreateDialogProps,
} from "./use-event-create-dialog";

import { ScoringModeSelector } from "../scoring/scoring-mode-selector";
import { ScoringRulesEditor } from "../scoring/scoring-rules-editor";
import { hasValidScoringNumbers } from "../../utils/scoring-number-validation";

export const EventCreateDialog = ({
  open,
  onOpenChange,
}: EventCreateDialogProps) => {
  const {
    createEvent,
    handleClose,
    t,
    step,
    scoringMode,
    form,
    onSubmit,
    setStep,
  } = useEventCreateDialog({ open, onOpenChange });

  const modeId = useId();
  const dateId = useId();
  const nameInputId = useId();
  const worldInputId = useId();
  const participationInputId = useId();
  const rulebookInputId = useId();

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!createEvent.isPending) handleClose(nextOpen);
      }}
    >
      <ScrollableDialogContent width="3xl">
        <IconDialogHeader
          icon={Trophy}
          title={t("events.createDialog.title")}
          description={
            step === 1
              ? t("events.scoring.chooseMode")
              : t("events.scoring.configureEvent")
          }
        />

        {step === 1 ? (
          <div className="p-5 space-y-4 overflow-y-auto">
            <p id={modeId} className="text-sm text-muted-foreground">
              {t("events.scoring.modeHint")}
            </p>
            <ScoringModeSelector
              aria-labelledby={modeId}
              value={scoringMode}
              onChange={(nextMode) =>
                form.setValue("scoringMode", nextMode, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
            />
          </div>
        ) : (
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="p-5 space-y-5 overflow-y-auto"
          >
            <div className="space-y-2">
              <Label htmlFor={nameInputId}>
                {t("events.createDialog.nameLabel")}
              </Label>
              <Input
                id={nameInputId}
                {...form.register("name")}
                placeholder={t("events.createDialog.namePlaceholder")}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor={worldInputId}>
                {t("events.createDialog.worldLabel")}
              </Label>
              <Input
                id={worldInputId}
                {...form.register("world")}
                placeholder={t("events.createDialog.worldPlaceholder")}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {(["startsAt", "endsAt"] as const).map((field) => (
                <div key={field} className="min-w-0 space-y-2">
                  <Label htmlFor={`${dateId}-${field}`}>
                    {t(`events.createDialog.${field}Label`)}
                  </Label>
                  <DateTimePicker
                    id={`${dateId}-${field}`}
                    value={form.watch(field)}
                    onChange={(value) => form.setValue(field, value)}
                    placeholder={t(`events.createDialog.${field}Placeholder`)}
                    timeLabel={t("common.dateTimePicker.time")}
                    clearLabel={t("common.dateTimePicker.clear")}
                    className="w-full"
                  />
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <Label htmlFor={participationInputId}>
                {t("events.settings.participationConfirmation")}
              </Label>
              <Input
                id={participationInputId}
                type="number"
                min={0}
                {...form.register("participationConfirmationMinutes", {
                  valueAsNumber: true,
                })}
              />
            </div>

            <div className="space-y-2">
              <Label
                htmlFor={rulebookInputId}
                className="flex items-center gap-1.5"
              >
                <BookOpenText className="size-3" />
                {t("events.rulebook.label")}
              </Label>
              <Textarea
                id={rulebookInputId}
                {...form.register("rulebookMarkdown")}
                placeholder={t("events.rulebook.placeholder")}
                className="min-h-[140px]"
              />
            </div>

            {scoringMode === "ADVANCED" && (
              <div className="space-y-3">
                <Label className="flex items-center gap-1.5">
                  <Settings className="size-3" />
                  {t("events.scoring.title")}
                </Label>
                <Controller
                  control={form.control}
                  name="scoringRules"
                  rules={{
                    validate: (value) =>
                      hasValidScoringNumbers(value) ||
                      t("events.scoring.validation.invalidRules"),
                  }}
                  render={({ field, fieldState }) => (
                    <ScoringRulesEditor
                      value={field.value}
                      onChange={field.onChange}
                      error={fieldState.error?.message}
                      ref={field.ref}
                    />
                  )}
                />
              </div>
            )}
          </form>
        )}

        {step === 1 ? (
          <DialogActionFooter
            cancelLabel={t("events.createDialog.cancel")}
            confirmLabel={t("events.createDialog.next")}
            confirmType="button"
            isPending={false}
            onCancel={() => handleClose(false)}
            onConfirm={() => setStep(2)}
          />
        ) : (
          <DialogActionFooter
            cancelLabel={t("events.createDialog.back")}
            confirmLabel={t("events.createDialog.create")}
            confirmType="button"
            isPending={createEvent.isPending}
            onCancel={() => setStep(1)}
            onConfirm={form.handleSubmit(onSubmit)}
          />
        )}
      </ScrollableDialogContent>
    </Dialog>
  );
};
