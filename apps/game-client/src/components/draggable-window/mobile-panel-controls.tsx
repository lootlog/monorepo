import { Blend, Maximize2, Minimize2, X } from "lucide-react";
import { useTranslation } from "@/i18n/translation";
import { IconButton } from "@/components/ui/icon-button";
import type { MobilePanelWindowId } from "@/lib/mobile-ui/mobile-windows";
import { useMobileUiStore } from "@/store/mobile-ui.store";
import { useWindowsStore, type WindowOpacity } from "@/store/windows.store";

const OPACITY_LEVELS: WindowOpacity[] = [1, 2, 3, 4, 5];

const ICON_SIZE = 16;

type MobilePanelControlsProps = {
  id: MobilePanelWindowId;
  isPortrait: boolean;
  closable: boolean;
  onClose: () => void;
};

export const MobilePanelControls = ({
  id,
  isPortrait,
  closable,
  onClose,
}: MobilePanelControlsProps) => {
  const { t } = useTranslation("common");
  const opacity = useWindowsStore((state) => state[id].opacity);
  const setOpacity = useWindowsStore((state) => state.setOpacity);
  const sheetExpanded = useMobileUiStore((state) => state.sheetExpanded);

  const toggleSheetExpanded = useMobileUiStore(
    (state) => state.toggleSheetExpanded,
  );

  const handleOpacityCycle = () => {
    const currentIndex = OPACITY_LEVELS.indexOf(opacity);
    const nextIndex = (currentIndex + 1) % OPACITY_LEVELS.length;
    setOpacity(id, OPACITY_LEVELS[nextIndex] ?? 4);
  };

  return (
    <div className="ll:flex ll:items-center ll:gap-0.5 ll:justify-self-end">
      {isPortrait ? (
        <IconButton
          label={
            sheetExpanded
              ? t("windowControls.collapseHeight")
              : t("windowControls.expandHeight")
          }
          onClick={toggleSheetExpanded}
        >
          {sheetExpanded ? (
            <Minimize2 size={ICON_SIZE} aria-hidden="true" />
          ) : (
            <Maximize2 size={ICON_SIZE} aria-hidden="true" />
          )}
        </IconButton>
      ) : null}
      <IconButton
        label={t("windowControls.opacityLevel", {
          level: opacity,
          max: OPACITY_LEVELS.length,
        })}
        onClick={handleOpacityCycle}
      >
        <Blend size={ICON_SIZE} aria-hidden="true" />
      </IconButton>
      {closable ? (
        <IconButton label={t("windowControls.closeWindow")} onClick={onClose}>
          <X size={ICON_SIZE} aria-hidden="true" />
        </IconButton>
      ) : null}
    </div>
  );
};
