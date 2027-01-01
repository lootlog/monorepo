import { useNpcListRowLayoutAnimation } from "@/features/npc-detector/hooks/use-npc-list-row-layout-animation";
import { useNpcListExitingRows } from "@/features/npc-detector/hooks/use-npc-list-exiting-rows";
import { ScrollArea } from "@/components/ui/scroll-area";
import { NpcListItem } from "@/features/npc-detector/components/npc-list-item";
import {
  type GameNpcWithLocation,
  useNpcDetectorStore,
} from "@/store/npc-detector.store";
import { useAnimationEffects } from "@/hooks/use-animation-effects";
import { useRowWindow } from "@/hooks/ui/use-row-window";
import { type FC, useLayoutEffect, useRef } from "react";
import type { DetectorSettings } from "@lootlog/schema/account-preferences";
import type { NpcTypeColors } from "@lootlog/schema/npc-appearance";
import { usePartyGatheringOrchestration } from "@/features/party-finder/hooks/use-party-gathering-orchestration";
import { useHasOwnedReadyRoom } from "@/features/party-finder/hooks/use-ready-rooms";
import { useWindowsStore } from "@/store/windows.store";
import { useShallow } from "zustand/react/shallow";
import { useNpcListLifecycle } from "@/features/npc-detector/hooks/use-npc-list-lifecycle";

type NpcsListProps = {
  detectorSettings: DetectorSettings;
  npcs?: GameNpcWithLocation[];
  npcTypeColors?: NpcTypeColors;
};

const NPC_ROW_HEIGHT_PX = 40;

export const NpcsList: FC<NpcsListProps> = ({
  detectorSettings,
  npcTypeColors,
  npcs,
}) => {
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const listContentRef = useRef<HTMLUListElement | null>(null);
  const itemCount = npcs?.length ?? 0;

  const { endIndex, startIndex } = useRowWindow({
    rowCount: itemCount,
    rowHeight: NPC_ROW_HEIGHT_PX,
    viewportRef: scrollViewportRef,
  });

  const {
    activeDetectionAnimations,
    clearDetectionAnimations,
    latestDetectionAnimationCycle,
    removeNpc,
    setNpcStates,
  } = useNpcDetectorStore(
    useShallow((state) => ({
      activeDetectionAnimations: state.activeDetectionAnimations,
      clearDetectionAnimations: state.clearDetectionAnimations,
      latestDetectionAnimationCycle: state.latestDetectionAnimationCycle,
      removeNpc: state.removeNpc,
      setNpcStates: state.setNpcStates,
    })),
  );

  const motionEnabled = useAnimationEffects();

  const hasActivePartyGathering = useHasOwnedReadyRoom();

  const setOpen = useWindowsStore((state) => state.setOpen);
  const orchestration = usePartyGatheringOrchestration();

  useNpcListLifecycle({
    activeDetectionAnimations,
    clearDetectionAnimations,
    npcs: npcs ?? [],
    setNpcStates,
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- scrolls the list to the top when a new detection animates in
  useLayoutEffect(() => {
    if (latestDetectionAnimationCycle === 0) return;
    scrollViewportRef.current?.scrollTo({
      top: 0,
      behavior: motionEnabled ? "smooth" : "auto",
    });
  }, [motionEnabled, latestDetectionAnimationCycle]);

  const hasMultipleNpcs = itemCount > 1;
  const totalHeight = itemCount * NPC_ROW_HEIGHT_PX;

  const visibleNpcs = npcs?.slice(startIndex, endIndex) ?? [];

  const { exitingNpcRows, setExitingNpcRows } = useNpcListExitingRows({
    npcs,
    startIndex,
    endIndex,
    animationEffectsEnabled: motionEnabled,
  });

  useNpcListRowLayoutAnimation({
    npcs,
    startIndex,
    endIndex,
    animationEffectsEnabled: motionEnabled,
    listContentRef,
    rowStride: NPC_ROW_HEIGHT_PX,
  });

  const renderedTotalHeight = Math.max(
    totalHeight,
    ...exitingNpcRows.map((row) => (row.index + 1) * NPC_ROW_HEIGHT_PX),
  );

  return (
    <ScrollArea
      ref={scrollViewportRef}
      className="ll:h-full ll:max-h-[inherit] ll:w-full"
    >
      <ul
        ref={listContentRef}
        className="ll:relative ll:w-full ll:m-0 ll:p-0 ll:list-none"
        style={{ height: renderedTotalHeight }}
      >
        {visibleNpcs.map((npc, visibleIndex) => {
          const npcIndex = startIndex + visibleIndex;

          return (
            <li
              key={npc.id}
              data-ll-npc-row-id={npc.id}
              aria-posinset={npcIndex + 1}
              aria-setsize={itemCount}
              className="ll-npc-list-row ll:absolute ll:left-0 ll:w-full"
              style={{
                height: NPC_ROW_HEIGHT_PX,
                top: npcIndex * NPC_ROW_HEIGHT_PX,
              }}
            >
              <NpcListItem
                npcTypeColors={npcTypeColors}
                animationEffectsEnabled={motionEnabled}
                npc={npc}
                detectionAnimationCycle={
                  activeDetectionAnimations[npc.id] ?? null
                }
                detectorSettings={detectorSettings}
                hasActivePartyGathering={hasActivePartyGathering}
                hasMultipleNpcs={hasMultipleNpcs}
                orchestration={orchestration}
                removeNpc={removeNpc}
                setNpcStates={setNpcStates}
                setOpen={setOpen}
              />
            </li>
          );
        })}
        {exitingNpcRows.map(({ index, npc, startedAt }) => (
          <li
            key={`exiting-${npc.id}-${startedAt}`}
            aria-hidden="true"
            className="ll:pointer-events-none ll:absolute ll:left-0 ll:w-full ll:animate-out ll:fade-out-0 ll:slide-out-to-right-3 ll:duration-short ll:ease-exit ll:transition-none"
            style={{
              height: NPC_ROW_HEIGHT_PX,
              top: index * NPC_ROW_HEIGHT_PX,
            }}
            onAnimationEnd={(event) => {
              if (event.currentTarget !== event.target) return;
              setExitingNpcRows((currentRows) =>
                currentRows.filter(
                  (row) => row.npc.id !== npc.id || row.startedAt !== startedAt,
                ),
              );
            }}
          >
            <NpcListItem
              npcTypeColors={npcTypeColors}
              animationEffectsEnabled={motionEnabled}
              npc={npc}
              detectionAnimationCycle={null}
              detectorSettings={detectorSettings}
              hasActivePartyGathering={hasActivePartyGathering}
              hasMultipleNpcs={hasMultipleNpcs}
              orchestration={orchestration}
              removeNpc={removeNpc}
              setNpcStates={setNpcStates}
              setOpen={setOpen}
            />
          </li>
        ))}
      </ul>
    </ScrollArea>
  );
};
