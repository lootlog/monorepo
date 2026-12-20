import { useState } from "react";

type BattleTurnSelectionInput = {
  battleId: string;
  requestedTurn: number | null;
  isWide: boolean;
};

export const useBattleTurnSelection = ({
  battleId,
  requestedTurn,
  isWide,
}: BattleTurnSelectionInput) => {
  const [selectedTurn, setSelectedTurn] = useState(requestedTurn);
  const [scrollTargetTurn, setScrollTargetTurn] = useState(requestedTurn);

  const [scrollTargetRequestId, setScrollTargetRequestId] = useState(
    requestedTurn === null ? 0 : 1,
  );

  const [syncedView, setSyncedView] = useState({
    battleId,
    requestedTurn,
    isWide,
  });

  const requestScroll = (turn: number | null) => {
    setScrollTargetTurn(turn);
    setScrollTargetRequestId((requestId) => requestId + 1);
  };

  if (
    syncedView.battleId !== battleId ||
    syncedView.requestedTurn !== requestedTurn ||
    syncedView.isWide !== isWide
  ) {
    setSyncedView({ battleId, requestedTurn, isWide });

    if (syncedView.battleId !== battleId) {
      setSelectedTurn(requestedTurn);
      setScrollTargetTurn(requestedTurn);
      setScrollTargetRequestId(requestedTurn === null ? 0 : 1);
    } else if (
      syncedView.requestedTurn !== requestedTurn &&
      requestedTurn !== null
    ) {
      setSelectedTurn(requestedTurn);
      requestScroll(requestedTurn);
    } else if (syncedView.isWide !== isWide && selectedTurn !== null) {
      requestScroll(selectedTurn);
    }
  }

  return {
    selectedTurn,
    setSelectedTurn,
    scrollTargetTurn,
    setScrollTargetTurn,
    scrollTargetRequestId,
    requestScroll,
  };
};
