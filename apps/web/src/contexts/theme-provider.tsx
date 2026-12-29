/* oxlint-disable react-doctor/jsx-no-constructed-context-values -- Vite React Compiler output caches this provider value and its callbacks by their actual dependencies; verified through the running Vite module transform. */
import { useInteractiveTheme } from "@/hooks/api/user/use-interactive-theme";
import { EmptyArtworkContext } from "@lootlog/ui/components/empty-state";
import { createSketchMotion } from "@/themes/sakura/sketch-motion";
import { useGardenPalette } from "@/themes/sakura/use-garden-palette";
import type { useWorkspaceLayout } from "@/themes/use-workspace-layout";
import { ThemeContext } from "./theme-context";
import { useState, type FC, type ReactNode } from "react";
import { useSession } from "@/hooks/auth/use-session";
import { useUpdateUserPreferences } from "@/hooks/api/user/use-user-preferences";
import { useUserThemes } from "@/hooks/api/user/use-user-themes";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import { useGetUserPreferences } from "@lootlog/client/main";
import type { CustomThemeDefinition } from "@lootlog/schema/custom-theme";
import {
  resolveStoredSelection,
  type ThemeSelection,
} from "@lootlog/ui/themes/resolver";
import { THEME_STORAGE_KEY } from "@lootlog/ui/themes/catalog";
import {
  readCachedCustomTheme,
  readCustomThemeId,
  writeCachedCustomTheme,
} from "@lootlog/ui/themes/custom-theme";
import {
  resolveThemeLook,
  useThemeSync,
  type ThemePersistence,
} from "@lootlog/ui/themes/theme-sync";

const localThemePersistence: ThemePersistence = {
  writeSelection: (selection) =>
    localStorage.setItem(THEME_STORAGE_KEY, selection),
  writeCustomTheme: writeCachedCustomTheme,
};

interface ThemeProviderProps {
  children: ReactNode;
  layout: ReturnType<typeof useWorkspaceLayout>;
}

export const ThemeProvider: FC<ThemeProviderProps> = ({ children, layout }) => {
  const { data: session, error } = useSession();

  const interactiveTheme = useInteractiveTheme(
    !error && (layout === "workspace" || layout === "gallery") ? session : null,
    layout === "gallery",
  );

  const { t } = useTranslation();
  const updatePreferences = useUpdateUserPreferences();

  const { data: preferences, isLoading } = useGetUserPreferences({
    query: {
      enabled: !!session?.user,
      retry: 1,
    },
  });

  const [localSelection, setLocalSelection] = useState<ThemeSelection>(() =>
    resolveStoredSelection(localStorage.getItem(THEME_STORAGE_KEY)),
  );

  const [hasThemeOverride, setHasThemeOverride] = useState(false);
  const [preview, setPreview] = useState<CustomThemeDefinition | null>(null);

  const selection =
    !isLoading && preferences?.theme && !hasThemeOverride
      ? resolveStoredSelection(preferences.theme)
      : localSelection;

  const { data: userThemes } = useUserThemes({
    enabled: !!session?.user && readCustomThemeId(selection) !== null,
  });

  const fallback = resolveThemeLook({
    selection,
    userThemes,
    cachedCustomThemes: [readCachedCustomTheme()],
    preview,
  });

  const garden =
    interactiveTheme?.active && !preview && !updatePreferences.isPending
      ? interactiveTheme.settings
      : undefined;

  const look = garden
    ? { ...fallback, theme: "default" as const, definition: null }
    : fallback;

  const { theme, customTheme } = look;
  useGardenPalette(garden);
  const [sketchMotion] = useState(createSketchMotion);

  const resolvedTheme = useThemeSync({
    selection,
    look,
    userThemes,
    persistence: localThemePersistence,
  });

  const setTheme = (nextSelection: ThemeSelection) => {
    setHasThemeOverride(true);
    setLocalSelection(nextSelection);
    updatePreferences.mutate(
      { theme: nextSelection },
      {
        onSuccess: () => setHasThemeOverride(false),
        onError: () => toast.error(t("settings.appearance.saveError")),
      },
    );
  };

  return (
    <ThemeContext.Provider
      value={{
        garden,
        interactiveTheme,
        theme,
        resolvedTheme,
        selection,
        customTheme,
        setTheme,
        setPreview,
        isLoading,
      }}
    >
      <EmptyArtworkContext.Provider
        value={garden?.animated ? sketchMotion : undefined}
      >
        {children}
      </EmptyArtworkContext.Provider>
    </ThemeContext.Provider>
  );
};
