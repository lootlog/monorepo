import { createFileRoute } from "@tanstack/react-router";
import { t } from "@/i18n/messages";
import { sectionTitle } from "@/lib/link-preview";
import { RecordingImport } from "@/components/recordings/recording-import";

export const Route = createFileRoute("/moderation/recordings")({
  head: () => ({
    meta: [
      {
        title: `${sectionTitle(t("moderation.tabs.recordings"), t("moderation.title"))} | ${t("meta.title")}`,
      },
    ],
  }),
  component: RecordingImport,
});
