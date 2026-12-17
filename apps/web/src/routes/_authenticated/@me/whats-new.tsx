import { createFileRoute } from "@tanstack/react-router";
import { WhatsNew } from "@/features/whats-new/whats-new";
import { whatsNewSearchParams } from "@/components/whats-new/use-whats-new-filters";

export const Route = createFileRoute("/_authenticated/@me/whats-new")({
  staticData: {
    navigation: ({ t }) => ({ label: t("layout.whatsNew.title") }),
  },
  validateSearch: whatsNewSearchParams.decode,
  component: WhatsNew,
});
