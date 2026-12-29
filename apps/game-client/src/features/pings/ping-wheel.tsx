import { useSyncExternalStore } from "react";
import { getFixedT } from "@/i18n/translation";
import {
  pingInteractionController,
  PING_WHEEL_INNER_RADIUS_PX,
  PING_WHEEL_OUTER_RADIUS_PX,
} from "./ping-interaction-controller";
import { PingPill } from "./ping-pill";
import { PING_TONES, getPingPresentation } from "./ping-presentation";
import {
  PING_WHEEL_CENTER as CENTER,
  PING_WHEEL_FRAME as FRAME,
  PING_WHEEL_SIZE as SIZE,
  pingWheelCirclePath as circlePath,
} from "./ping-wheel-geometry";
import { PingWheelIcon } from "./ping-wheel-icon";
import { PingWheelRing } from "./ping-wheel-ring";

const t = getFixedT("pings");

export const PingWheel = () => {
  const snapshot = useSyncExternalStore(
    pingInteractionController.subscribe,
    pingInteractionController.getSnapshot,
  );

  if (!snapshot) {
    return null;
  }

  const { menu, selectedType, visualCenter } = snapshot;

  const selectedLabel = selectedType
    ? t(getPingPresentation(selectedType).translationKey)
    : null;

  const idleLabel = menu.title ?? t("wheel.cancelHint");
  const centre = menu.centre ? getPingPresentation(menu.centre) : null;
  const centreSelected = menu.centre !== null && selectedType === menu.centre;

  return (
    <div
      aria-label={t("wheel.ariaLabel", {
        selection: selectedLabel ?? t("wheel.cancelHint"),
      })}
      aria-live="polite"
      className="ll:fixed ll:select-none ll:animate-in ll:fade-in-0 ll:zoom-in-95 ll:duration-100 ll:motion-reduce:animate-none"
      role="status"
      style={{
        height: SIZE,
        left: visualCenter.x - CENTER,
        pointerEvents: "none",
        top: visualCenter.y - CENTER,
        width: SIZE,
        zIndex: 2_147_483_000,
      }}
    >
      <svg
        aria-hidden="true"
        className="ll:h-full ll:w-full ll:overflow-visible"
        style={{ filter: "drop-shadow(0 4px 10px rgba(0, 0, 0, 0.6))" }}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
      >
        <path
          d={circlePath(PING_WHEEL_OUTER_RADIUS_PX + FRAME)}
          fill="#3f3b3d"
          stroke="#150f0d"
          strokeWidth={2}
        />
        <path
          d={circlePath(PING_WHEEL_OUTER_RADIUS_PX + FRAME - 1)}
          fill="none"
          stroke="#b6bbc1b0"
        />
        <PingWheelRing ring={menu.ring} selectedType={selectedType} />
        <path
          d={circlePath(PING_WHEEL_INNER_RADIUS_PX - 3)}
          fill={centre ? PING_TONES[centre.tone].fill : "#1c1a1e"}
          stroke={centreSelected ? "#eddb5e" : "#150f0d"}
          strokeWidth={centreSelected ? 1.6 : 1}
        />
        {centre ? (
          <PingWheelIcon
            icon={centre.icon}
            selected={centreSelected}
            dimmed={selectedType !== null && !centreSelected}
            x={CENTER}
            y={CENTER}
          />
        ) : (
          <circle cx={CENTER} cy={CENTER} fill="#cac094" r={3} />
        )}
      </svg>
      <PingPill
        style={{
          left: "50%",
          position: "absolute",
          top: "100%",
          transform: "translate(-50%, 4px)",
        }}
      >
        {selectedLabel ?? <span style={{ color: "#bebebe" }}>{idleLabel}</span>}
      </PingPill>
    </div>
  );
};
