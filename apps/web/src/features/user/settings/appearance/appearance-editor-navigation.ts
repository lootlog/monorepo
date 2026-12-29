import type { RouteNavigation } from "@/navigation/app-navigation";

export const appearanceEditorNavigation: RouteNavigation = ({
  t,
  parentPath,
}) => ({
  ancestors: [
    {
      label: t("settings.appearance.title"),
      path: `${parentPath}/appearance`,
    },
  ],
  label: t("settings.appearance.editor.breadcrumb"),
});
