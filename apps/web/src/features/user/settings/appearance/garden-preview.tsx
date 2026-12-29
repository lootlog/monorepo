import { TOOLBAR_BUTTON } from "@/components/common/toolbar-button";
import { AppErrorBoundary } from "@/components/router/app-error-boundary";
import type { SakuraSettings } from "@lootlog/schema/interactive-theme";
import { Button } from "@lootlog/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@lootlog/ui/components/dialog";
import { Spinner } from "@lootlog/ui/components/spinner";
import { Maximize, X } from "lucide-react";
import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";

const Garden = lazy(() => import("@/themes/sakura/garden"));

export const GardenPreview = ({
  settings,
}: {
  settings: Required<SakuraSettings>;
}) => {
  const { t } = useTranslation();

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button {...TOOLBAR_BUTTON} icon={<Maximize className="size-4" />} />
        }
      >
        {t("settings.appearance.garden.preview")}
      </DialogTrigger>
      <DialogContent
        data-garden-preview=""
        showCloseButton={false}
        className="sakura-preview h-dvh max-h-none max-w-none place-items-center overflow-hidden rounded-none border-0 sm:max-w-none"
      >
        <DialogTitle className="sr-only">
          {t("settings.appearance.garden.title", {
            time: t(`settings.appearance.garden.times.${settings.timeOfDay}`),
          })}
        </DialogTitle>
        <AppErrorBoundary
          fallback={() => (
            <p role="alert">{t("settings.appearance.garden.failed")}</p>
          )}
        >
          <Suspense fallback={<Spinner />}>
            <Garden settings={settings} />
          </Suspense>
        </AppErrorBoundary>
        <DialogClose
          render={
            <Button variant="secondary" icon={<X className="size-4" />} />
          }
          className="absolute top-4 right-4 z-10"
        >
          {t("common.close")}
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
};
