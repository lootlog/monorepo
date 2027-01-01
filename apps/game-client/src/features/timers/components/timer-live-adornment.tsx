import type { TimerWithTimeLeft } from "../utils/timers-utils";
import { TimerMapPlayersAdornment } from "./timer-map-players-adornment";
import { useTimerMapStatus } from "./timer-map-presence-provider";

export function TimerLiveAdornment({ timer }: { timer: TimerWithTimeLeft }) {
  const status = useTimerMapStatus(timer);

  return <TimerMapPlayersAdornment {...status} />;
}
