import { useState } from "react";

type AssignmentAction = "assign" | "unassign";

type AssignmentHandler = (mapId: string) => Promise<readonly string[]>;

export function useMapAssignment(
  mapId: string,
  handlers: Record<AssignmentAction, AssignmentHandler | undefined>,
) {
  const [pendingAction, setPendingAction] = useState<AssignmentAction | null>(
    null,
  );

  const runAssignment = async (action: AssignmentAction) => {
    const run = handlers[action];

    if (pendingAction || !run) return;
    setPendingAction(action);
    await run(mapId).finally(() => setPendingAction(null));
  };

  return { pendingAction, runAssignment };
}
