import { AppErrorBoundary } from "@/components/router/app-error-boundary";
import Garden from "@/themes/sakura/garden";
import type { SakuraSettings } from "@lootlog/schema/interactive-theme";
import { useTranslation } from "react-i18next";
import "./garden-sample.css";

export default function GardenSample({
  settings,
}: {
  settings: SakuraSettings;
}) {
  const { t } = useTranslation();

  return (
    <div className="garden-sample sakura-preview absolute inset-0 isolate grid place-items-center overflow-hidden bg-background text-foreground">
      <AppErrorBoundary
        fallback={() => (
          <p role="alert">{t("settings.appearance.garden.failed")}</p>
        )}
      >
        {settings.opacity === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("settings.appearance.garden.hidden")}
          </p>
        ) : (
          <Garden settings={settings} slot="pond" />
        )}
      </AppErrorBoundary>
    </div>
  );
}
