import {
  getPingRingAngle,
  PING_WHEEL_INNER_RADIUS_PX,
  PING_WHEEL_OUTER_RADIUS_PX,
} from "./ping-interaction-controller";
import {
  PING_TONES,
  getPingPresentation,
  type PingType,
} from "./ping-presentation";
import { pingWheelPointAt, pingWheelWedgePath } from "./ping-wheel-geometry";
import { PingWheelIcon } from "./ping-wheel-icon";

type PingWheelRingProps = {
  ring: readonly PingType[];
  selectedType: PingType | null;
};

export const PingWheelRing = ({ ring, selectedType }: PingWheelRingProps) =>
  ring.map((type, index) => {
    const presentation = getPingPresentation(type);
    const tone = PING_TONES[presentation.tone];
    const selected = type === selectedType;

    const iconPoint = pingWheelPointAt(
      (PING_WHEEL_OUTER_RADIUS_PX + PING_WHEEL_INNER_RADIUS_PX) / 2,
      getPingRingAngle(index, ring.length),
    );

    return (
      <g key={type}>
        <path
          d={pingWheelWedgePath(index, ring.length)}
          fill={tone.fill}
          fillOpacity={selected ? 1 : 0.78}
          fillRule="evenodd"
          stroke={selected ? "#eddb5e" : tone.border}
          strokeWidth={selected ? 1.6 : 1}
        />
        <PingWheelIcon
          icon={presentation.icon}
          selected={selected}
          dimmed={selectedType !== null && !selected}
          {...iconPoint}
        />
      </g>
    );
  });
