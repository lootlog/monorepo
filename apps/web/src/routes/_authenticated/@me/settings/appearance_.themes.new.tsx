import { createFileRoute } from "@tanstack/react-router";
import { appearanceEditorNavigation } from "@/features/user/settings/appearance/appearance-editor-navigation";
import { ThemeBasePickerPage } from "@/features/user/settings/appearance/theme-base-picker-page";

export const Route = createFileRoute(
  "/_authenticated/@me/settings/appearance_/themes/new",
)({
  staticData: { navigation: appearanceEditorNavigation },
  component: ThemeBasePickerPage,
});
