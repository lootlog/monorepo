import { t } from "@/i18n/messages";
import { sectionTitle, wikiPageHead } from "@/lib/link-preview";

export const setSectionHead = (path: string, titleKey: string) =>
  wikiPageHead({
    path,
    title: t(titleKey),
    documentTitle: sectionTitle(t(titleKey), t("equipment.title")),
    description: t("setPage.description"),
    noindex: true,
  });
