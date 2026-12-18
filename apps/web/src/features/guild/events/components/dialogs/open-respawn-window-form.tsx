import { DialogActionFooter } from "@/components/common/dialog-action-footer";
import { useForm } from "react-hook-form";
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
};

type OpenRespawnWindowFormProps = {
  onConfirm: (options: OpenRespawnWindowOptions) => Promise<void>;
  onCancel: () => void;
  isLoading: boolean;
};

const requiredDate = (message: string) =>
  Schema.Date.annotate({ message }).annotateKey({ messageMissingKey: message });

const createFormSchema = (t: (key: string) => string) =>
  Schema.toStandardSchemaV1(
    Schema.Struct({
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
    maxTime: later,
  };
};

export const OpenRespawnWindowForm = ({
  onConfirm,
  onCancel,
  isLoading,
}: OpenRespawnWindowFormProps) => {
  const { t } = useTranslation();

  const formSchema = createFormSchema(t);

  const form = useForm<FormValues>({
    resolver: standardSchemaResolver(formSchema),
    defaultValues: getDefaultValues(),
  });

  const handleConfirm = async (values: FormValues) => {
    if (isLoading) return;

    try {
      await onConfirm({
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
