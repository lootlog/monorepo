type BattlePanelSelectedTurnParams = {
  availableTurns: number[];
  requestedTurn: number | null;
  selectedTurn: number | null;
};

const isAvailableTurn = (availableTurns: number[], turn: number | null) =>
  turn !== null && availableTurns.includes(turn);

export const getBattlePanelSelectedTurn = ({
  availableTurns,
  requestedTurn,
  selectedTurn,
}: BattlePanelSelectedTurnParams) => {
  if (isAvailableTurn(availableTurns, requestedTurn)) {
    return requestedTurn;
  }

  if (isAvailableTurn(availableTurns, selectedTurn)) {
    return selectedTurn;
  }

  return availableTurns[0] ?? null;
};
