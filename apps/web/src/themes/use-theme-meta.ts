import { useTheme } from "@/hooks/context/use-theme";
import { getThemeFamily } from "@lootlog/ui/themes/resolver";

export const useThemeMeta = () => {
  const themeState = useTheme();

  return {
    ...themeState,
    family: getThemeFamily(themeState.theme),
  };
};
