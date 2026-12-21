import { getFixedT } from "@/i18n/translation";
import { WindowOverlayPanel } from "@/components/draggable-window/window-overlay-panel";
import { AddHeroSightingForm } from "@/features/hero-sightings/components/add-hero-sighting-form";

const t = getFixedT("heroSightings");

type AddHeroSightingPanelProps = {
  world: string;
  onClose: () => void;
  className?: string;
};

export function AddHeroSightingPanel({
  world,
  onClose,
  className,
}: AddHeroSightingPanelProps) {
  return (
    <WindowOverlayPanel
      title={t("addForm.title")}
      onClose={onClose}
      className={className}
    >
      <AddHeroSightingForm world={world} onClose={onClose} />
    </WindowOverlayPanel>
  );
}
