import { EventDateTimePicker } from "../shared/event-date-time-picker";
import { DialogActionFooter } from "@/components/common/dialog-action-footer";
import { useId, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useWindowStatus } from "../../hooks/use-window-status";
import { toDateTimeLocalValue } from "../../utils/date-time-local";
import { useTranslation } from "react-i18next";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { Schema } from "effect";
import { Checkbox } from "@lootlog/ui/components/checkbox";
import { Input } from "@lootlog/ui/components/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@lootlog/ui/components/form";

export type CloseRespawnWindowOptions = {
  createNewWindow: boolean;
  reason: string;
  effortOnly: boolean;
  killedAt?: string;
  newMinSpawnTime?: string;
  newMaxSpawnTime?: string;
};

type CloseRespawnWindowFormProps = {
  onConfirm: (options: CloseRespawnWindowOptions) => Promise<void>;
  onCancel: () => void;
  isLoading: boolean;
  settlementPolicy?: "KILL" | "EFFORT" | "BOTH";
  window?: SettlementWindow;
  canOpen?: boolean;
  isReview?: boolean;
};

export type SettlementWindow = { minSpawnTime: string; maxSpawnTime: string };

const FormFields = Schema.Struct({
  createNewWindow: Schema.Boolean,
  reason: Schema.String,
  effortOnly: Schema.Boolean,
  killedAt: Schema.String,
  minTime: Schema.String,
  maxTime: Schema.String,
});

type FormValues = typeof FormFields.Type;

const MINUTE_MS = 60_000;

const parseKilledAt = (value: string, window: SettlementWindow | undefined) => {
  const killedAt = Date.parse(value);
  const min = window ? Date.parse(window.minSpawnTime) : Number.NaN;

  return killedAt < min && min - killedAt < MINUTE_MS ? min : killedAt;
};

const createFormSchema = (
  t: (key: string) => string,
  window: SettlementWindow | undefined,
) =>
  Schema.toStandardSchemaV1(
    FormFields.check(
      Schema.makeFilter((data) => {
        const issues: Array<Schema.FilterIssue> = [];

        if (!data.effortOnly) {
          const killedAt = parseKilledAt(data.killedAt, window);

          if (Number.isNaN(killedAt))
            issues.push({
              path: ["killedAt"],
              issue: t("events.respawn.killTimeRequired"),
            });
          else if (
            killedAt > Date.now() ||
            (window && killedAt < Date.parse(window.minSpawnTime))
          )
            issues.push({
              path: ["killedAt"],
              issue: t("events.respawn.killTimeInvalid"),
            });
        }

        if (!data.reason.trim())
          issues.push({
            path: ["reason"],
            issue: t("events.respawn.reasonRequired"),
          });

        if (!data.createNewWindow) return issues;

        if (!data.minTime) {
          issues.push({
            path: ["minTime"],
            issue: t("events.respawn.minTimeRequired"),
          });
        }

        if (!data.maxTime) {
          issues.push({
            path: ["maxTime"],
            issue: t("events.respawn.maxTimeRequired"),
          });
        }

        if (
          data.minTime &&
          data.maxTime &&
          !(new Date(data.minTime) < new Date(data.maxTime))
        ) {
          issues.push({
            path: ["maxTime"],
            issue: t("events.respawn.invalidTimeRange"),
          });
        }

        return issues;
      }),
    ),
  );

export const CloseRespawnWindowForm = ({
  onConfirm,
  onCancel,
  isLoading,
  settlementPolicy = "BOTH",
  window,
  canOpen,
  isReview = false,
}: CloseRespawnWindowFormProps) => {
  const { t } = useTranslation();
  const effortHintId = useId();

  const [initialKilledAt] = useState(() =>
    toDateTimeLocalValue(isReview && window ? window.maxSpawnTime : new Date()),
  );

  const formSchema = createFormSchema(t, window);

  const windowStatus = useWindowStatus(
    window?.minSpawnTime ?? null,
    window?.maxSpawnTime ?? null,
  );

  const effortAvailable =
    settlementPolicy !== "KILL" &&
    windowStatus !== "OPEN" &&
    windowStatus !== "WAITING";

  const form = useForm<FormValues>({
    resolver: standardSchemaResolver(formSchema),
    defaultValues: {
      createNewWindow: false,
      reason: "",
      effortOnly: settlementPolicy === "EFFORT" || effortAvailable,
      killedAt: initialKilledAt,
      minTime: "",
      maxTime: "",
    },
  });

  const effortOnly = useWatch({ control: form.control, name: "effortOnly" });

  const createNewWindow = useWatch({
    control: form.control,
    name: "createNewWindow",
  });

  const handleConfirm = async (values: FormValues) => {
    let newMinSpawnTime: string | undefined;
    let newMaxSpawnTime: string | undefined;

    if (values.createNewWindow && values.minTime && values.maxTime) {
      newMinSpawnTime = new Date(values.minTime).toISOString();
      newMaxSpawnTime = new Date(values.maxTime).toISOString();
    }

    if (isLoading) return;

    try {
      await onConfirm({
        reason: values.reason.trim(),
        effortOnly: values.effortOnly,
        killedAt: values.effortOnly
          ? undefined
          : new Date(parseKilledAt(values.killedAt, window)).toISOString(),
        createNewWindow: values.createNewWindow,
        newMinSpawnTime,
        newMaxSpawnTime,
      });
      form.reset();
    } catch {}
  };

  return (
    <Form {...form}>
      <form
        className="flex min-h-0 flex-col"
        onSubmit={form.handleSubmit(handleConfirm)}
      >
        <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5">
          <p className="text-sm text-muted-foreground">
            {t("events.respawn.closeWindowDesc")}
          </p>

          <FormField
            control={form.control}
            name="effortOnly"
            render={({ field }) => (
              <FormItem className="grid gap-1.5">
                <div className="flex items-center gap-2">
                  <FormControl
                    render=<Checkbox
                      disabled={settlementPolicy !== "BOTH" || !effortAvailable}
                      aria-describedby={
                        effortAvailable ? undefined : effortHintId
                      }
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  />
                  <FormLabel>{t("events.respawn.effortOnly")}</FormLabel>
                </div>
                {settlementPolicy !== "KILL" && !effortAvailable && (
                  <p
                    id={effortHintId}
                    className="text-xs text-muted-foreground"
                  >
                    {t("events.respawn.effortUnavailable")}
                  </p>
                )}
              </FormItem>
            )}
          />
          {!effortOnly && (
            <FormField
              control={form.control}
              name="killedAt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("events.respawn.killedAt")}</FormLabel>
                  <FormControl
                    render=<EventDateTimePicker
                      required
                      value={field.value}
                      onChange={field.onChange}
                    />
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
          <FormField
            control={form.control}
            name="reason"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("events.respawn.reason")}</FormLabel>
                <FormControl
                  render=<Input
                    maxLength={300}
                    aria-required
                    placeholder={t("events.respawn.reasonPlaceholder")}
                    {...field}
                  />
                />
                <FormMessage />
              </FormItem>
            )}
          />
          {canOpen && (
            <FormField
              control={form.control}
              name="createNewWindow"
              render={({ field }) => (
                <FormItem className="flex items-center gap-2">
                  <FormControl
                    render=<Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  />
                  <FormLabel>{t("events.respawn.createNewWindow")}</FormLabel>
                </FormItem>
              )}
            />
          )}

          {createNewWindow && (
            <div className="space-y-4 border-t border-border/70 pt-4">
              <FormField
                control={form.control}
                name="minTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("events.respawn.minSpawnTime")}</FormLabel>
                    <FormControl
                      render=<EventDateTimePicker
                        value={field.value}
                        onChange={field.onChange}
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
                      render=<EventDateTimePicker
                        value={field.value}
                        onChange={field.onChange}
                      />
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          )}
        </div>

        <DialogActionFooter
          cancelLabel={t("common.cancel")}
          confirmLabel={t("events.respawn.closeWindowButton")}
          isPending={isLoading}
          confirmDisabled={settlementPolicy === "EFFORT" && !effortAvailable}
          onCancel={onCancel}
        />
      </form>
    </Form>
  );
};
