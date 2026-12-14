import { createFileRoute } from "@tanstack/react-router";
import { SetSkills } from "@/components/skills/set-skills";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";

export const Route = createFileRoute("/set/_editor/skills")({
  component: SetSkills,
  head: () =>
    wikiPageHead({
      path: "/set/skills",
      title: t("setPage.skillsTab"),
      documentTitle: `${t("setPage.skillsTab")} – ${t("equipment.title")}`,
      description: t("setPage.description"),
      noindex: true,
    }),
});
