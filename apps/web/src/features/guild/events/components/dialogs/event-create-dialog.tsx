import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { DialogActionFooter } from "@/components/common/dialog-action-footer";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import { DateTimePicker } from "@lootlog/ui/components/date-time-picker";
import { Dialog } from "@lootlog/ui/components/dialog";
import { FieldError } from "@lootlog/ui/components/field";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { Trophy } from "lucide-react";
import { useId } from "react";
import { PillToggleGroup } from "@/components/common/pill-toggle-group";
import { createEventDraft, EVENT_KINDS } from "../../utils/event-draft";
import { EventSourceField } from "./event-source-field";
import { EventTargetRow } from "./event-target-row";
import { EventTargetSearch } from "./event-target-search";
import {
  useEventCreateDialog,
  type EventCreateDialogProps,
} from "./use-event-create-dialog";
import { WorldField } from "./world-field";

export function EventCreateDialog(props: EventCreateDialogProps) {
  const {
    t,
    guildId,
    canScore,
    values,
    setValues,
    world,
    worlds,
    submitted,
    errors,
    busy,
    setCopying,
    addTargets,
    changeKind,
    save,
    close,
    discarding,
    setDiscarding,
  } = useEventCreateDialog(props);

  const prefix = useId();
  const nameInvalid = submitted && errors.name;
  const worldInvalid = submitted && errors.world;

  return (
    <Dialog
      open={props.open}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <ScrollableDialogContent width="2xl">
        <IconDialogHeader
          icon={Trophy}
          title={t("events.createDialog.title")}
          description={t("events.createDialog.description")}
        />
        <form
          id={prefix}
          noValidate
          className="min-h-0 space-y-4 overflow-y-auto p-4 text-sm sm:p-5"
          onSubmit={(event) => {
            event.preventDefault();

            if (errors.name || errors.world)
              event.currentTarget
                .querySelector<HTMLElement>(
                  `[data-field="${errors.name ? "name" : "world"}"] :is(input, button)`,
                )
                ?.focus();
            void save("PUBLISHED");
          }}
        >
          <div className="space-y-2">
            <PillToggleGroup
              label={t("events.kind.label")}
              value={values.kind}
              options={EVENT_KINDS.map((kind) => ({
                value: kind,
                label: t(`events.kind.${kind}`),
              }))}
              onValueChange={changeKind}
            />
            <p className="text-xs text-muted-foreground">
              {t(`events.kind.hint.${values.kind}`)}
            </p>
          </div>
          <EventSourceField
            guildId={guildId}
            canScore={canScore}
            disabled={busy}
            onLoading={setCopying}
            onSelect={(configuration) =>
              setValues((current) => ({
                ...createEventDraft(),
                kind: current.kind,
                ...configuration,
                name: current.name.trim()
                  ? current.name
                  : (configuration?.name ?? ""),
                world: current.world ?? configuration?.world,
                startsAt: current.startsAt,
                endsAt: current.endsAt,
              }))
            }
          />
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-y-4">
            <div className="space-y-2" data-field="name">
              <Label htmlFor={`${prefix}-name`}>
                {t("events.createDialog.nameLabel")}
              </Label>
              <Input
                id={`${prefix}-name`}
                value={values.name}
                aria-invalid={nameInvalid}
                aria-describedby={
                  nameInvalid ? `${prefix}-name-error` : undefined
                }
                placeholder={t("events.createDialog.namePlaceholder")}
                onChange={(event) =>
                  setValues({ ...values, name: event.target.value })
                }
              />
              {nameInvalid && (
                <FieldError id={`${prefix}-name-error`}>
                  {t("events.createDialog.nameRequired")}
                </FieldError>
              )}
            </div>
            <div className="space-y-2" data-field="world">
              <WorldField
                worlds={worlds}
                value={world}
                disabled={busy}
                invalid={worldInvalid}
                errorId={`${prefix}-world-error`}
                onChange={(next) => setValues({ ...values, world: next })}
              />
              {worldInvalid && (
                <FieldError id={`${prefix}-world-error`}>
                  {t("events.createDialog.worldRequired")}
                </FieldError>
              )}
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor={`${prefix}-startsAt`}>
                {t("events.createDialog.startsAtLabel")}
              </Label>
              <DateTimePicker
                required
                id={`${prefix}-startsAt`}
                value={values.startsAt}
                onChange={(startsAt) => {
                  if (startsAt) setValues({ ...values, startsAt });
                }}
                placeholder={t("common.dateTimePicker.placeholder")}
                timeLabel={t("common.dateTimePicker.time")}
                clearLabel={t("common.dateTimePicker.clear")}
              />
            </div>
            {values.kind === "TIMED" && (
              <div className="min-w-0 space-y-2">
                <Label htmlFor={`${prefix}-endsAt`}>
                  {t("events.createDialog.endsAtLabel")}
                </Label>
                <DateTimePicker
                  id={`${prefix}-endsAt`}
                  value={values.endsAt}
                  min={values.startsAt}
                  aria-invalid={errors.endsAt}
                  aria-describedby={
                    errors.endsAt ? `${prefix}-endsAt-error` : undefined
                  }
                  onChange={(endsAt) => setValues({ ...values, endsAt })}
                  placeholder={t("events.createDialog.noEnd")}
                  timeLabel={t("common.dateTimePicker.time")}
                  clearLabel={t("common.dateTimePicker.clear")}
                />
                {errors.endsAt && (
                  <FieldError id={`${prefix}-endsAt-error`}>
                    {t("events.createDialog.endDateMustBeAfterStart")}
                  </FieldError>
                )}
              </div>
            )}
          </div>
          <EventTargetSearch
            guildId={guildId}
            world={world}
            targets={values.targets}
            onAdd={(added) => void addTargets(added)}
          />
          {values.targets.length > 0 && (
            <ul className="divide-y overflow-hidden rounded-lg border">
              {values.targets.map((target) => (
                <EventTargetRow
                  key={target.npcName}
                  guildId={guildId}
                  kind={values.kind}
                  target={target}
                  onChange={(changed) =>
                    setValues((current) => ({
                      ...current,
                      targets: current.targets.map((item) =>
                        item.npcName === changed.npcName ? changed : item,
                      ),
                    }))
                  }
                  onRemove={() =>
                    setValues((current) => ({
                      ...current,
                      targets: current.targets.filter(
                        (item) => item.npcName !== target.npcName,
                      ),
                    }))
                  }
                />
              ))}
            </ul>
          )}
        </form>
        <DialogActionFooter
          confirmForm={prefix}
          cancelLabel={t("events.createDialog.saveDraft")}
          confirmLabel={t("events.create")}
          isPending={busy}
          onCancel={() => void save("DRAFT")}
        />
        <ConfirmDialog
          open={discarding}
          onOpenChange={setDiscarding}
          title={t("events.createDialog.discardTitle")}
          description={t("events.createDialog.discardDescription")}
          confirmButtonLabel={t("events.createDialog.discard")}
          cancelButtonLabel={t("events.createDialog.keepEditing")}
          onConfirm={() => props.onOpenChange(false)}
        />
      </ScrollableDialogContent>
    </Dialog>
  );
}
