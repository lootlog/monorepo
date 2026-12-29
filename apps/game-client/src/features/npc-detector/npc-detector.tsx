import { useAutoHeightWindow } from "@/components/draggable-window/use-auto-height-window";
import { DraggableWindow } from "@/components/draggable-window/draggable-window";
import { NpcsList } from "@/features/npc-detector/components/npcs-list";
import { useDetectorWindowNpcs } from "@/features/npc-detector/hooks/use-detector-window-npcs";
import { useNpcDetectorStore } from "@/store/npc-detector.store";
import { useWindowsStore } from "@/store/windows.store";
import { getFixedT } from "@/i18n/translation";
import { useNpcTypeColors } from "@/lib/settings-persistence/use-appearance-settings";

const t = getFixedT("npcDetector");

export const NpcDetector = () => {
  const { npcTypeColors } = useNpcTypeColors();
  const open = useWindowsStore((state) => state["npc-detector"].open);

  const autoHeightProps = useAutoHeightWindow("npc-detector");
  const setOpen = useWindowsStore((state) => state.setOpen);

  const clearNpcs = useNpcDetectorStore((state) => state.clearNpcs);
  const { npcs: filteredNpcs, settings } = useDetectorWindowNpcs();

  const handleClose = () => {
    setOpen("npc-detector", false);
    clearNpcs();
  };

  return (
    <DraggableWindow
      isOpen={open && filteredNpcs.length > 0}
      {...autoHeightProps}
      title={t("window.title")}
      onClose={handleClose}
      contentClassName="ll:-mx-1 ll:-mb-1"
      resizable
      minHeight={82}
      maxHeight={600}
      minWidth={242}
    >
      <NpcsList
        detectorSettings={settings}
        npcTypeColors={npcTypeColors}
        npcs={filteredNpcs}
      />
    </DraggableWindow>
  );
};
