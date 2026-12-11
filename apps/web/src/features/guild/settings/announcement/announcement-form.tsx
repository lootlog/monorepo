import { BandSection } from "@lootlog/ui/components/band-section";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@lootlog/ui/components/form";
import { Switch } from "@lootlog/ui/components/switch";
import { Textarea } from "@lootlog/ui/components/textarea";
import { toast } from "@lootlog/ui/lib/toast";
import { ORGANIZATION_ANNOUNCEMENT_MAX_LENGTH } from "@lootlog/schema/organization-announcement";
import {
  getGuildsControllerGetGuildAnnouncementQueryKey,
  useGuildsControllerUpdateGuildAnnouncement,
  type OrganizationAnnouncementResponseDto,
} from "@lootlog/client/main";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { UnsavedChangesBar } from "@/components/ui/unsaved-changes-bar";
import { useCurrentUserGuild } from "@/hooks/api/use-current-user-guild";
import {
  DATE_TIME_WITH_SECONDS_FORMAT,
  timestampToDate,
} from "@/utils/date/parse-timestamp-to-date";
import { getGuildSettingsErrorMessage } from "../get-guild-settings-error-message";
import { AnnouncementPreview } from "./announcement-preview";

type AnnouncementFormValues = { text: string; enabled: boolean };

type AnnouncementFormProps = {
  guildId: string;
  announcement: OrganizationAnnouncementResponseDto;
};

const toFormValues = (
  announcement: OrganizationAnnouncementResponseDto,
): AnnouncementFormValues => ({
  text: announcement?.text ?? "",
  enabled: announcement?.enabled ?? false,
});

export const AnnouncementForm = ({
  guildId,
  announcement,
}: AnnouncementFormProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const guildName = useCurrentUserGuild(guildId)?.name ?? "";

  const { mutate: updateAnnouncement, isPending } =
    useGuildsControllerUpdateGuildAnnouncement();

  const form = useForm<AnnouncementFormValues>({
    values: toFormValues(announcement),
    resetOptions: { keepDirtyValues: true },
  });

  const save = ({ text, enabled }: AnnouncementFormValues) => {
    if (isPending) return;

    updateAnnouncement(
      { pathParams: { guildId }, data: { text: text.trim(), enabled } },
      {
        onSuccess: (saved) => {
          queryClient.setQueryData(
            getGuildsControllerGetGuildAnnouncementQueryKey({ guildId }),
            saved,
          );
          form.reset(toFormValues(saved), { keepDirtyValues: false });
          toast.success(t("settings.announcement.toasts.saved"));
        },
        onError: (error) => {
          toast.error(
            getGuildSettingsErrorMessage(error, t) ??
              t("settings.announcement.toasts.error"),
          );
        },
      },
    );
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(save)} className="pb-24">
        <BandSection
          id="settings-announcement"
          title={t("settings.announcement.title")}
          description={t("settings.announcement.description")}
        >
          <FormField
            control={form.control}
            name="enabled"
            rules={{ deps: ["text"] }}
            render={({ field }) => (
              <FormItem className="flex max-w-2xl flex-row items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <FormLabel>
                    {t("settings.announcement.toggleLabel")}
                  </FormLabel>
                  <FormDescription className="text-xs">
                    {t("settings.announcement.toggleDescription")}
                  </FormDescription>
                </div>
                <FormControl
                  render=<Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="text"
            rules={{
              validate: (text, { enabled }) =>
                !enabled ||
                text.trim().length > 0 ||
                t("settings.announcement.textRequired"),
            }}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("settings.announcement.label")}</FormLabel>
                <p className="max-w-2xl text-xs text-muted-foreground">
                  {t("settings.announcement.hint")}
                </p>
                <FormControl
                  render=<Textarea
                    className="min-h-28 max-w-2xl resize-y"
                    placeholder={t("settings.announcement.placeholder")}
                    maxLength={ORGANIZATION_ANNOUNCEMENT_MAX_LENGTH}
                    {...field}
                    onChange={(event) =>
                      field.onChange(event.target.value.replace(/\s+/g, " "))
                    }
                  />
                />
                <div className="flex max-w-2xl items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <FormMessage />
                    {announcement && (
                      <FormDescription>
                        {t("settings.announcement.updatedAt", {
                          date: timestampToDate(
                            announcement.updatedAt,
                            DATE_TIME_WITH_SECONDS_FORMAT,
                          ),
                        })}
                      </FormDescription>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {field.value.length}/{ORGANIZATION_ANNOUNCEMENT_MAX_LENGTH}
                  </span>
                </div>
                <AnnouncementPreview
                  guildName={guildName}
                  text={field.value.trim()}
                />
              </FormItem>
            )}
          />
        </BandSection>

        <UnsavedChangesBar
          isDirty={form.formState.isDirty}
          isSubmitting={isPending}
          onReset={() => form.reset(undefined, { keepDirtyValues: false })}
        />
      </form>
    </Form>
  );
};
