import { createFileRoute } from "@tanstack/react-router";
import { appearanceEditorNavigation } from "@/features/user/settings/appearance/appearance-editor-navigation";
import { ThemeEditorPage } from "@/features/user/settings/appearance/theme-editor-page";

export const Route = createFileRoute(
  "/_authenticated/@me/settings/appearance_/themes/$themeId",
)({
  staticData: { navigation: appearanceEditorNavigation },
  component: ThemeEditorPage,
});
