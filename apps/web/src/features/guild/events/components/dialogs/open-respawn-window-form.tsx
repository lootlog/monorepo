import { Checkbox } from "@lootlog/ui/components/checkbox";

import { DialogActionFooter } from "@/components/common/dialog-action-footer";
import { Label } from "@lootlog/ui/components/label";
import { useId, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { Schema } from "effect";
import { DateTimePicker } from "@lootlog/ui/components/date-time-picker";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@lootlog/ui/components/form";

export type OpenRespawnWindowOptions = {
  minSpawnTime: string;
  maxSpawnTime: string;
  isFirst: boolean;
  updateSharedTimer: boolean;
  additionalHeroIds?: string[];
};

type OpenRespawnWindowFormProps = {
  onConfirm: (options: OpenRespawnWindowOptions) => Promise<void>;
  onCancel: () => void;
  isLoading: boolean;
  canUpdateTimer?: boolean;
  additionalTargets?: { id: string; npcName: string }[];
};

const requiredDate = (message: string) =>
  Schema.Date.annotate({ message }).annotateKey({ messageMissingKey: message });

const createFormSchema = (t: (key: string) => string) =>
  Schema.toStandardSchemaV1(
    Schema.Struct({
      isFirst: Schema.Boolean,
      updateSharedTimer: Schema.Boolean,
      minTime: requiredDate(t("events.respawn.minTimeRequired")),
      maxTime: requiredDate(t("events.respawn.maxTimeRequired")),
    }).check(
      Schema.makeFilter((data) =>
        data.minTime < data.maxTime
          ? undefined
          : { path: ["maxTime"], issue: t("events.respawn.invalidTimeRange") },
      ),
    ),
  );

type FormValues = ReturnType<typeof createFormSchema>["Type"];

const getDefaultValues = () => {
  const now = new Date();
  const later = new Date();
  later.setHours(later.getHours() + 3);

  return {
    minTime: now,
    isFirst: false,
    updateSharedTimer: false,
    maxTime: later,
  };
};

export const OpenRespawnWindowForm = ({
  onConfirm,
  onCancel,
  isLoading,
  canUpdateTimer,
  additionalTargets = [],
}: OpenRespawnWindowFormProps) => {
  const { t } = useTranslation();

  const prefix = useId();
  const formSchema = createFormSchema(t);

  const form = useForm<FormValues>({
    resolver: standardSchemaResolver(formSchema),
    defaultValues: getDefaultValues(),
  });

  const isFirst = useWatch({ control: form.control, name: "isFirst" });
  const [selected, setSelected] = useState<string[]>([]);
  const additionalHeroIds = isFirst ? selected : [];
  const bulk = additionalHeroIds.length > 0;

  const handleConfirm = async (values: FormValues) => {
    if (isLoading) return;

    try {
      await onConfirm({
        isFirst: values.isFirst,
        updateSharedTimer:
          !bulk && Boolean(canUpdateTimer) && values.updateSharedTimer,
        ...(bulk && { additionalHeroIds }),
        minSpawnTime: values.minTime.toISOString(),
        maxSpawnTime: values.maxTime.toISOString(),
      });
      form.reset(getDefaultValues());
    } catch {}
  };

  return (
    <Form {...form}>
      <form
        className="flex min-h-0 flex-col"
        onSubmit={form.handleSubmit(handleConfirm)}
      >
        <div className="min-h-0 space-y-4 overflow-y-auto p-5">
          <FormField
            control={form.control}
            name="minTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("events.respawn.minSpawnTime")}</FormLabel>
                <FormControl
                  render=<DateTimePicker
                    value={field.value}
                    onChange={field.onChange}
                    placeholder={t("common.dateTimePicker.placeholder")}
                    timeLabel={t("common.dateTimePicker.time")}
                    clearLabel={t("common.dateTimePicker.clear")}
                    className="w-full"
                  />
                />
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="maxTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("events.respawn.maxSpawnTime")}</FormLabel>
                <FormControl
                  render=<DateTimePicker
                    value={field.value}
                    onChange={field.onChange}
                    placeholder={t("common.dateTimePicker.placeholder")}
                    timeLabel={t("common.dateTimePicker.time")}
                    clearLabel={t("common.dateTimePicker.clear")}
                    className="w-full"
                  />
                />
                <FormMessage />
              </FormItem>
            )}
          />
          {(["isFirst", "updateSharedTimer"] as const).map((name) =>
            name === "updateSharedTimer" && (!canUpdateTimer || bulk) ? null : (
              <FormField
                key={name}
                control={form.control}
                name={name}
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2">
                    <FormControl
                      render=<Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    />
                    <FormLabel>{t(`events.respawn.${name}`)}</FormLabel>
                  </FormItem>
                )}
              />
            ),
          )}
          {isFirst && additionalTargets.length > 0 && (
            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">
                {t("events.respawn.additional")}
              </legend>
              <p className="text-sm text-muted-foreground">
                {t("events.respawn.batchHint")}
              </p>
              {additionalTargets.map((target) => (
                <div className="flex items-center gap-2" key={target.id}>
                  <Checkbox
                    id={prefix + target.id}
                    checked={selected.includes(target.id)}
                    onCheckedChange={(checked) =>
                      setSelected(
                        checked
                          ? [...selected, target.id]
                          : selected.filter((id) => id !== target.id),
                      )
                    }
                  />
                  <Label htmlFor={prefix + target.id}>{target.npcName}</Label>
                </div>
              ))}
            </fieldset>
          )}
        </div>
        <DialogActionFooter
          cancelLabel={t("common.cancel")}
          confirmLabel={t("events.respawn.openWindowButton")}
          isPending={isLoading}
          onCancel={onCancel}
        />
      </form>
    </Form>
  );
};
