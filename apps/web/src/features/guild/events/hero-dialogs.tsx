import type { useHeroDetail } from "./use-hero-detail";
import { CloseRespawnWindowDialog } from "./components/dialogs/close-respawn-window-dialog";
import { MapManageDialog } from "./components/dialogs/map-manage-dialog";
import { MemberAssignmentModal } from "./components/dialogs/member-assignment-modal";
import { OpenRespawnWindowDialog } from "./components/dialogs/open-respawn-window-dialog";

export function HeroDialogs({
  model,
}: {
  model: Extract<ReturnType<typeof useHeroDetail>, { status: "ready" }>;
}) {
  const {
    mapManageOpen,
    selectedMap,
    assignmentOpen,
    setAssignmentOpen,
    handleAssignFromModal,
    handleUnassignFromModal,
    selectedWindow,
    canUpdateTimer,
    handleCloseRespawnWindow,
    closeRespawnWindow,
    openWindowOpen,
    setOpenWindowOpen,
    handleOpenRespawnWindow,
    openRespawnWindow,
    hero,
    canManage,
    setMapManageOpen,
    queryGuildId,
    queryEventId,
    manageAssignments,
    assignmentAllowed,
    assignmentEnabledAt,
    assignmentDisabledMessage,
    settleWindows,
    manageWindows,
    heroTimer,
    reviews,
    setSelectedWindow,
  } = model;

  const selectedReview = reviews?.find(
    (review) => review.id === selectedWindow,
  );

  return (
    <>
      {mapManageOpen && canManage && (
        <MapManageDialog
          key={hero.id}
          open={mapManageOpen}
          onOpenChange={setMapManageOpen}
          guildId={queryGuildId}
          eventId={queryEventId}
          hero={hero}
        />
      )}
      {selectedMap && assignmentOpen && manageAssignments && (
        <MemberAssignmentModal
          open={assignmentOpen}
          onOpenChange={setAssignmentOpen}
          mapName={selectedMap.mapName}
          assignedMembers={selectedMap.assignedMembers ?? []}
          onAssign={handleAssignFromModal}
          onUnassign={handleUnassignFromModal}
          disabled={!assignmentAllowed}
          enabledAt={assignmentEnabledAt}
          disabledMessage={assignmentDisabledMessage}
        />
      )}
      <CloseRespawnWindowDialog
        settlementPolicy={hero.settlementPolicy}
        window={selectedReview ?? heroTimer}
        isReview={selectedReview !== undefined}
        open={!!selectedWindow && settleWindows}
        canOpen={manageWindows && selectedWindow === heroTimer?.windowId}
        onOpenChange={(open) => {
          if (!open) setSelectedWindow(undefined);
        }}
        heroName={hero.npcName}
        onConfirm={handleCloseRespawnWindow}
        isLoading={closeRespawnWindow.isPending}
      />
      <OpenRespawnWindowDialog
        open={openWindowOpen && manageWindows}
        additionalTargets={model.event.heroNpcs.filter(
          (target) =>
            target.id !== hero.id &&
            !model.timers?.some(
              (timer) => timer.heroId === target.id && timer.windowId,
            ),
        )}
        canUpdateTimer={canUpdateTimer}
        onOpenChange={setOpenWindowOpen}
        heroName={hero.npcName}
        onConfirm={handleOpenRespawnWindow}
        isLoading={openRespawnWindow.isPending}
      />
    </>
  );
}
