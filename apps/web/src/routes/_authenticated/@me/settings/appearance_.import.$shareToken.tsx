import { createFileRoute } from "@tanstack/react-router";
import { appearanceEditorNavigation } from "@/features/user/settings/appearance/appearance-editor-navigation";
import { ThemeImportPage } from "@/features/user/settings/appearance/theme-import-page";

export const Route = createFileRoute(
  "/_authenticated/@me/settings/appearance_/import/$shareToken",
)({
  staticData: { navigation: appearanceEditorNavigation },
  component: ThemeImportPage,
});
