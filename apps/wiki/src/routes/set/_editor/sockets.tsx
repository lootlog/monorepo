import { createFileRoute } from "@tanstack/react-router";
import { SetSocketComponents } from "@/components/equipment/set-socket-components";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";

export const Route = createFileRoute("/set/_editor/sockets")({
  component: SetSocketComponents,
  head: () =>
    wikiPageHead({
      path: "/set/sockets",
      title: t("setPage.socketsTab"),
      documentTitle: `${t("setPage.socketsTab")} – ${t("equipment.title")}`,
      description: t("setPage.description"),
      noindex: true,
    }),
});
