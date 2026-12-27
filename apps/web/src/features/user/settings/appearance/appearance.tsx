import { SETTINGS_GRID } from "../settings-grid";
import { AppErrorBoundary } from "@/components/router/app-error-boundary";
import { CreateButton } from "@/components/common/create-button";
import { TOOLBAR_BUTTON } from "@/components/common/toolbar-button";
import { BandSection } from "@lootlog/ui/components/band-section";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { SettingsTabPage } from "@/components/common/settings-tab-page";
import { ROUTES } from "@/config/routes";
import { useUserThemes } from "@/hooks/api/user/use-user-themes";
import { useUserLimits } from "@/hooks/api/user/use-user-limits";
import { useTheme } from "@/hooks/context/use-theme";
import { THEME_CATALOG } from "@lootlog/ui/themes/catalog";
import {
  createDefinitionFromBase,
  customThemeStyle,
  loadCustomThemeFont,
  toCustomThemePreference,
} from "@lootlog/ui/themes/custom-theme";
import { isThemeId, previewThemeClass } from "@lootlog/ui/themes/resolver";
import {
  getBuiltInThemePreview,
  getCustomThemePreview,
} from "@/themes/theme-preview";
import { Button } from "@lootlog/ui/components/button";
import { Link, useSearch } from "@tanstack/react-router";
import { cn } from "cn";
import {
  Download,
  Pencil,
  Share2,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { lazy, Suspense, useEffect, useEffectEvent, type FC } from "react";
import { useTranslation } from "react-i18next";
import { DeleteThemeDialog } from "./delete-theme-dialog";
import { ImportThemeDialog } from "./import-theme-dialog";
import { ShareThemeDialog } from "./share-theme-dialog";
import { themeCountLabel } from "./theme-count-label";
import { ThemeRow } from "./theme-row";
import { ThemeRowSkeleton } from "./theme-row-skeleton";
import { useCreateTheme } from "./use-create-theme";
import "./appearance.css";

const GardenSection = lazy(() => import("./garden-section"));

export const AppearanceSettings: FC = () => {
  const { t } = useTranslation();
  const { selection, setTheme, interactiveTheme } = useTheme();

  const {
    data: userThemes,
    isPending,
    isError,
    isFetching,
    refetch,
  } = useUserThemes();

  const { data: limits } = useUserLimits();
  const { create, isPending: isCreating } = useCreateTheme();

  const { theme: themeParam } = useSearch({
    from: "/_authenticated/@me/settings/appearance",
  });

  const applyThemeParam = useEffectEvent(() => {
    if (
      themeParam &&
      isThemeId(themeParam) &&
      (interactiveTheme?.active || themeParam !== selection)
    ) {
      setTheme(themeParam);
    }
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- applies a theme chosen through the theme link parameter
  useEffect(() => {
    applyThemeParam();
  }, [themeParam]);

  const themeCount = userThemes?.length ?? 0;

  const canCreate =
    userThemes !== undefined &&
    limits !== undefined &&
    themeCount < limits.customThemes;

  const createLabel = t("settings.appearance.customSection.create");
  const importLabel = t("settings.appearance.import.action");
  const inUseLabel = t("settings.appearance.actions.inUse");
  const sharedLabel = t("settings.appearance.actions.shared");

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- starts loading the fonts of the user's custom themes
  useEffect(() => {
    for (const userTheme of userThemes ?? []) {
      loadCustomThemeFont(userTheme.definition);
    }
  }, [userThemes]);

  const themeTitle = (themeId: string) =>
    t(`settings.appearance.themes.${themeId}.title`);

  return (
    <SettingsTabPage title={t("settings.appearance.title")}>
      {interactiveTheme && (
        <AppErrorBoundary
          fallback={() => (
            <p role="alert">{t("settings.appearance.garden.failed")}</p>
          )}
        >
          <Suspense fallback={null}>
            <GardenSection theme={interactiveTheme} />
          </Suspense>
        </AppErrorBoundary>
      )}
      <BandSection
        id="appearance-custom-themes"
        title={t("settings.appearance.customSection.title")}
        count={themeCountLabel(userThemes?.length, limits?.customThemes)}
        tiled
        trailing={
          <span className="flex items-center gap-1.5">
            <ImportThemeDialog
              trigger={
                <Button
                  {...TOOLBAR_BUTTON}
                  disabled={!canCreate}
                  icon=<Download className="size-4" />
                  aria-label={importLabel}
                >
                  <span className="max-sm:sr-only">{importLabel}</span>
                </Button>
              }
            />
            <CreateButton
              toolbar
              disabled={!canCreate}
              nativeButton={false}
              render={<Link to={ROUTES.user.settings.newTheme} />}
            >
              {createLabel}
            </CreateButton>
          </span>
        }
      >
        {isPending ? (
          <ul className={SETTINGS_GRID} aria-hidden>
            <ThemeRowSkeleton action />
          </ul>
        ) : isError && !userThemes ? (
          <QueryErrorNotice
            message={t("settings.appearance.customSection.loadError")}
            isRetrying={isFetching}
            onRetry={() => void refetch()}
          />
        ) : themeCount > 0 ? (
          <ul className={SETTINGS_GRID}>
            {userThemes?.map((userTheme) => (
              <ThemeRow
                key={userTheme.id}
                title={userTheme.name}
                description={t("settings.appearance.basedOn", {
                  base: themeTitle(userTheme.definition.baseThemeId),
                })}
                preview={getCustomThemePreview(userTheme.definition)}
                themeClass={previewThemeClass(userTheme.definition.baseThemeId)}
                themeStyle={customThemeStyle(userTheme.definition)}
                activeLabel={inUseLabel}
                sharedLabel={userTheme.shareToken ? sharedLabel : undefined}
                isActive={
                  !interactiveTheme?.active &&
                  selection === toCustomThemePreference(userTheme.id)
                }
                onSelect={() => setTheme(toCustomThemePreference(userTheme.id))}
                action={
                  <>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("settings.appearance.actions.editLabel", {
                        name: userTheme.name,
                      })}
                      nativeButton={false}
                      render={
                        <Link to={ROUTES.user.settings.theme(userTheme.id)} />
                      }
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <ShareThemeDialog
                      theme={userTheme}
                      trigger={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t(
                            userTheme.shareToken
                              ? "settings.appearance.actions.sharedLabel"
                              : "settings.appearance.actions.shareLabel",
                            { name: userTheme.name },
                          )}
                          className={cn(
                            userTheme.shareToken &&
                              "text-primary hover:text-primary",
                          )}
                        >
                          <Share2 className="size-4" />
                        </Button>
                      }
                    />
                    <DeleteThemeDialog
                      theme={userTheme}
                      trigger={
                        <Button
                          variant="ghost-destructive"
                          size="icon-sm"
                          aria-label={t(
                            "settings.appearance.actions.deleteLabel",
                            { name: userTheme.name },
                          )}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      }
                    />
                  </>
                }
              />
            ))}
          </ul>
        ) : (
          <p
            className={cn(
              "py-3 text-sm text-muted-foreground",
              LIST_TILE_INSET_CLASS,
            )}
          >
            {t("settings.appearance.customSection.empty")}
          </p>
        )}
      </BandSection>

      <BandSection
        id="appearance-built-in-themes"
        title={t("settings.appearance.builtInSection.title")}
        tiled
      >
        <ul className={SETTINGS_GRID}>
          {THEME_CATALOG.map(({ name }) => (
            <ThemeRow
              key={name}
              title={themeTitle(name)}
              description={t(`settings.appearance.themes.${name}.description`)}
              preview={getBuiltInThemePreview(name)}
              themeClass={previewThemeClass(name)}
              themeStyle={customThemeStyle(createDefinitionFromBase(name))}
              activeLabel={inUseLabel}
              isActive={!interactiveTheme?.active && selection === name}
              onSelect={() => setTheme(name)}
              action={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={!canCreate || isCreating}
                  aria-label={t("settings.appearance.actions.customizeLabel", {
                    name: themeTitle(name),
                  })}
                  onClick={() =>
                    create(
                      t("settings.appearance.copyName", {
                        name: themeTitle(name),
                      }),
                      createDefinitionFromBase(name),
                    )
                  }
                >
                  <SlidersHorizontal className="size-4" />
                </Button>
              }
            />
          ))}
        </ul>
      </BandSection>
    </SettingsTabPage>
  );
};
