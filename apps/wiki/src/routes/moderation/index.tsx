import { createFileRoute } from "@tanstack/react-router";
import { t } from "@/i18n/messages";
import { sectionTitle } from "@/lib/link-preview";
import { ModerationQueue } from "@/components/reports/moderation-queue";

export const Route = createFileRoute("/moderation/")({
  head: () => ({
    meta: [
      {
        title: `${sectionTitle(t("moderation.tabs.reports"), t("moderation.title"))} | ${t("meta.title")}`,
      },
    ],
  }),
  component: ModerationQueue,
});
