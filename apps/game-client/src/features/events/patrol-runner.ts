import { create } from "zustand";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import {
  EVENT_PATROL_FRESH_MS,
  type PatrolRequest,
  type PatrolSnapshot,
} from "@lootlog/protocol/realtime";
import { useSocket } from "@/contexts/socket-context";
import type { AppSocket } from "@/lib/socket";
import { isOrganizationAccessDenied } from "@lootlog/client/realtime";

type Request = typeof PatrolRequest.Type;

type Snapshot = typeof PatrolSnapshot.Type;

type Identity = Pick<
  Request,
  "organizationId" | "target" | "npcName" | "npcLevel" | "cycle" | "world"
> & { npcType: string };

type Runner = {
  socket: AppSocket;
  request: Request;
  key: QueryKey;
  until: number;
};

const useRunner = create<{ active?: Runner | undefined; switching: boolean }>(
  () => ({ switching: false }),
);

let expiry: ReturnType<typeof setTimeout> | undefined;

function setActive(active?: Runner) {
  clearTimeout(expiry);
  useRunner.setState({ active });

  if (active)
    expiry = setTimeout(
      () => setActive(),
      Math.max(0, active.until - Date.now()),
    );
}

export function useRunningHeroId() {
  const { socket, connected } = useSocket();

  return useRunner(({ active }) =>
    connected && active?.socket === socket
      ? active?.request.target?.heroId
      : undefined,
  );
}

function matchesRunner(a: Identity, b: Identity) {
  return (
    a.organizationId === b.organizationId &&
    a.world === b.world &&
    a.cycle === b.cycle &&
    a.npcType === b.npcType &&
    a.npcLevel === b.npcLevel &&
    a.npcName === b.npcName &&
    a.target?.heroId === b.target?.heroId &&
    a.target?.eventId === b.target?.eventId
  );
}

export function useRunnerSwitch(identity: Identity) {
  const { socket } = useSocket();
  const switching = useRunner((state) => state.switching);

  const other = useRunner(({ active }) =>
    Boolean(
      active &&
      active.socket === socket &&
      !matchesRunner(active.request, identity),
    ),
  );

  return { switching, other };
}

function stopRequest(request: Request): Request {
  const { position: _position, required: _required, ...rest } = request;

  return { ...rest, action: "stop", points: [] };
}

function syncRunner(
  socket: AppSocket,
  request: Request,
  key: QueryKey,
  result: Snapshot,
) {
  const runner = result.records.find(
    (item) => item.kind === "runner" && item.owned,
  );

  const previous = useRunner.getState().active;

  if (
    runner &&
    (!previous ||
      previous.socket !== socket ||
      matchesRunner(previous.request, request) ||
      request.action === "run")
  ) {
    const until = Date.now() + EVENT_PATROL_FRESH_MS - (result.at - runner.at);

    if (
      !previous ||
      previous.socket !== socket ||
      previous.request.mapId !== request.mapId ||
      Math.abs(previous.until - until) > 1000 ||
      request.action === "run"
    ) {
      setActive({ socket, request: stopRequest(request), key, until });
    }
  } else if (
    !runner &&
    previous?.socket === socket &&
    matchesRunner(previous.request, request) &&
    (request.action === "stop" || request.action === "snapshot")
  ) {
    setActive();
  }
}

export async function exchangePatrol(
  socket: AppSocket,
  request: Request,
  key: QueryKey,
  client: QueryClient,
) {
  const { active, switching } = useRunner.getState();
  const changing = request.action === "run" || request.action === "stop";

  if (changing && switching) throw new Error("Pending patrol change");

  if (changing) useRunner.setState({ switching: true });

  try {
    if (
      request.action === "run" &&
      active &&
      active.socket === socket &&
      active.until > Date.now() &&
      !matchesRunner(active.request, request)
    ) {
      try {
        const stopped = await socket.request(
          "event.patrol",
          active.request,
          5000,
        );

        if (client.getQueryState(active.key))
          client.setQueryData<Snapshot>(active.key, stopped);
      } catch (error) {
        if (!isOrganizationAccessDenied(error)) throw error;
      }

      setActive();
    }

    const result = await socket.request("event.patrol", request, 5000);

    const previous = client.getQueryData<Snapshot>(key);

    if (!previous || result.at >= previous.at)
      syncRunner(socket, request, key, result);

    return result;
  } finally {
    if (changing) useRunner.setState({ switching: false });
  }
}
