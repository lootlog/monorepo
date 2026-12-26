import { DetailSkeleton } from "@/components/common/detail-skeleton";
import { SettingsListError } from "@/components/common/settings-list-error";
import { BandSection } from "@lootlog/ui/components/band-section";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { ThemeSettingRow } from "./theme-setting-row";
import { DETAIL_BAR_BUTTON } from "@/components/common/detail-bar-buttons";
import { MetaItem } from "@/components/common/meta-item";
import { DetailNotFound } from "@/components/common/detail-not-found";
import { ROUTES } from "@/config/routes";
import { useUserThemes } from "@/hooks/api/user/use-user-themes";
import { useTheme } from "@/hooks/context/use-theme";
import { toCustomThemePreference } from "@lootlog/ui/themes/custom-theme";
import { getCustomThemePreview } from "@/themes/theme-preview";
import { Button } from "@lootlog/ui/components/button";
import { useNavigate, useParams } from "@tanstack/react-router";
import {
  Check,
  Layers,
  Link2,
  PaletteIcon,
  Share2,
  Trash2,
} from "lucide-react";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import { DeleteThemeDialog } from "./delete-theme-dialog";
import { ShareThemeDialog } from "./share-theme-dialog";
import { ThemeEditorForm } from "./theme-editor-form";

export const ThemeEditorPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { interactiveTheme, selection, setTheme } = useTheme();
  const { data: userThemes, isError, isFetching, refetch } = useUserThemes();

  const { themeId } = useParams({
    from: "/_authenticated/@me/settings/appearance_/themes/$themeId",
  });

  const theme = userThemes?.find(({ id }) => id === themeId) ?? null;

  const preference = toCustomThemePreference(themeId);
  const isActive = !interactiveTheme?.active && selection === preference;

  if (userThemes && !theme) {
    return (
      <DetailNotFound
        icon={PaletteIcon}
        title={t("settings.appearance.editor.notFound")}
        description={t("settings.appearance.editor.notFoundDescription")}
        backTo={ROUTES.user.settings.appearance}
        backLabel={t("settings.appearance.editor.backToList")}
      />
    );
  }

  if (!theme) {
    if (isError)
      return (
        <SettingsListError
          title={t("settings.appearance.editor.loadError")}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      );

    return (
      <DetailSkeleton
        meta={<Skeleton className="h-4 w-44" />}
        actions={Array.from({ length: isActive ? 3 : 4 }, (_, index) => (
          <Skeleton key={index} className="h-10 w-24 rounded-md" />
        ))}
      >
        <BandSection
          id="theme-editor-name"
          title={t("settings.appearance.editor.nameSection")}
        >
          <Skeleton className="h-9 w-full max-w-sm" />
        </BandSection>
        <BandSection
          id="theme-editor-colors"
          title={t("settings.appearance.editor.colors.title")}
          tiled
        >
          <ul>
            {["accent", "background", "separator"].map((key) => (
              <ThemeSettingRow
                key={key}
                label={t(
                  key === "separator"
                    ? "settings.appearance.editor.tokens.separator"
                    : `settings.appearance.editor.colors.${key}`,
                )}
                description={t(
                  `settings.appearance.editor.colors.${key}Description`,
                )}
              >
                <Skeleton className="h-9 w-12" />
                <Skeleton className="h-9 w-28" />
              </ThemeSettingRow>
            ))}
          </ul>
        </BandSection>
      </DetailSkeleton>
    );
  }

  const baseTitle = t(
    `settings.appearance.themes.${theme.definition.baseThemeId}.title`,
  );

  return (
    <ThemeEditorForm
      key={theme.id}
      theme={theme}
      name={theme.name}
      media={
        <span
          aria-hidden
          className="size-2.5 shrink-0 rounded-full"
          style={{
            backgroundColor: getCustomThemePreview(theme.definition).colors[0],
          }}
        />
      }
      meta={
        <>
          <MetaItem icon={Layers}>
            {t("settings.appearance.basedOn", { base: baseTitle })}
          </MetaItem>
          {isActive && (
            <MetaItem icon={Check}>
              {t("settings.appearance.editor.active")}
            </MetaItem>
          )}
          {theme.shareToken && (
            <MetaItem icon={Link2}>
              {t("settings.appearance.editor.share.sharedMeta")}
            </MetaItem>
          )}
        </>
      }
      actions={
        <>
          {!isActive && (
            <Button
              {...DETAIL_BAR_BUTTON}
              icon=<Check className="size-4" />
              onClick={() => setTheme(preference)}
            >
              {t("settings.appearance.editor.apply")}
            </Button>
          )}
          <ShareThemeDialog
            theme={theme}
            trigger={
              <Button
                {...DETAIL_BAR_BUTTON}
                icon={
                  theme.shareToken ? (
                    <Link2 className="size-4" />
                  ) : (
                    <Share2 className="size-4" />
                  )
                }
                className={cn(
                  DETAIL_BAR_BUTTON.className,
                  theme.shareToken && "text-primary hover:text-primary",
                )}
              >
                {theme.shareToken
                  ? t("settings.appearance.editor.share.shared")
                  : t("settings.appearance.editor.share.action")}
              </Button>
            }
          />
          <DeleteThemeDialog
            theme={theme}
            onDeleted={async () => {
              await navigate({ to: ROUTES.user.settings.appearance });
            }}
            trigger={
              <Button
                {...DETAIL_BAR_BUTTON}
                icon=<Trash2 className="size-4" />
                className={cn(
                  DETAIL_BAR_BUTTON.className,
                  "hover:bg-destructive/10 hover:text-destructive",
                )}
              >
                {t("settings.appearance.editor.delete.action")}
              </Button>
            }
          />
        </>
      }
    />
  );
};
