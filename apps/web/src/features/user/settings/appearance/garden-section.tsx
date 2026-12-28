import type { ThemeContextType } from "@/contexts/theme-context";
import fox from "@/themes/sakura/fox.webp";
import {
  DEFAULT_SAKURA_SETTINGS,
  type SakuraSettings,
} from "@lootlog/schema/interactive-theme";
import { BandSection } from "@lootlog/ui/components/band-section";
import { Button } from "@lootlog/ui/components/button";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import { isEqual } from "es-toolkit";
import { RotateCcw, Save, SlidersHorizontal } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { useTranslation } from "react-i18next";
import { GardenControls } from "./garden-controls";
import { GardenPreview } from "./garden-preview";
import { ThemeRow } from "./theme-row";

const GardenSample = lazy(() => import("./garden-sample"));

export default function GardenSection({
  theme,
}: {
  theme: NonNullable<ThemeContextType["interactiveTheme"]>;
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState<Required<SakuraSettings> | null>(null);
  const saved = theme.settings;
  const settings = draft ?? saved;

  const title = t("settings.appearance.garden.title", {
    time: t(`settings.appearance.garden.times.${saved.timeOfDay}`),
  });

  const save = (next: SakuraSettings) => theme.save(next, () => setDraft(null));

  return (
    <BandSection
      id="appearance-interactive"
      title={t("settings.appearance.garden.collection")}
      trailing={<GardenPreview settings={settings} />}
      tiled
    >
      <ul data-slot="garden-selection">
        <ThemeRow
          title={title}
          description={t("settings.appearance.garden.description")}
          preview={{
            image: fox,
            color: "#100e19",
            colors: ["#f2a9c6", "#ebc58b", "#100e19"],
            radius: "default",
          }}
          themeClass="sakura-preview"
          themeStyle={{}}
          activeLabel={t("settings.appearance.actions.inUse")}
          isActive={theme.active}
          onSelect={() => {
            if (theme.active) setExpanded(true);
            else if (!theme.isSaving) save(settings);
          }}
          action={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-expanded={expanded}
              aria-label={t("settings.appearance.actions.customizeLabel", {
                name: title,
              })}
              onClick={() => {
                if (expanded) setDraft(null);
                setExpanded(!expanded);
              }}
            >
              <SlidersHorizontal className="size-4" />
            </Button>
          }
        />
      </ul>
      {expanded && (
        <>
          <fieldset disabled={theme.isSaving} className="@container min-w-0">
            <legend className="sr-only">{title}</legend>
            <div className="grid @min-[54rem]:grid-cols-2 @min-[54rem]:grid-rows-[1fr_auto]">
              <div className="relative min-h-[clamp(8rem,26dvh,15rem)] @min-[54rem]:col-start-2 @min-[54rem]:min-h-0">
                <Suspense fallback={null}>
                  <GardenSample settings={settings} />
                </Suspense>
              </div>
              <GardenControls settings={settings} onChange={setDraft} />
            </div>
          </fieldset>
          <div
            className={cn(
              "flex flex-wrap items-center gap-2 border-b py-3",
              LIST_TILE_INSET_CLASS,
            )}
          >
            <Button
              variant="ghost"
              size="sm"
              icon={<RotateCcw className="size-4" />}
              disabled={
                theme.isSaving || isEqual(settings, DEFAULT_SAKURA_SETTINGS)
              }
              onClick={() => setDraft(DEFAULT_SAKURA_SETTINGS)}
            >
              {t("settings.appearance.editor.reset")}
            </Button>
            <Button
              className="ml-auto"
              variant="ghost"
              size="sm"
              disabled={theme.isSaving || isEqual(settings, saved)}
              onClick={() => setDraft(null)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              size="sm"
              icon={<Save className="size-4" />}
              loading={theme.isSaving}
              disabled={theme.active && isEqual(settings, saved)}
              onClick={() => save(settings)}
            >
              {theme.active
                ? t("common.save")
                : t("settings.appearance.garden.apply")}
            </Button>
          </div>
        </>
      )}
    </BandSection>
  );
}
