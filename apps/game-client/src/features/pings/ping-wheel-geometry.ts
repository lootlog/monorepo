import {
  PING_WHEEL_INNER_RADIUS_PX,
  PING_WHEEL_OUTER_RADIUS_PX,
  getPingRingAngle,
} from "./ping-interaction-controller";

export const PING_WHEEL_OUTER = PING_WHEEL_OUTER_RADIUS_PX;

export const PING_WHEEL_INNER = PING_WHEEL_INNER_RADIUS_PX;

export const PING_WHEEL_FRAME = 3;

export const PING_WHEEL_CENTER = PING_WHEEL_OUTER + PING_WHEEL_FRAME;

export const PING_WHEEL_SIZE = PING_WHEEL_CENTER * 2;

const WEDGE_GAP_DEG = 1.5;

export const pingWheelPointAt = (radius: number, angleFromTop: number) => {
  const radians = ((angleFromTop - 90) * Math.PI) / 180;

  return {
    x: PING_WHEEL_CENTER + Math.cos(radians) * radius,
    y: PING_WHEEL_CENTER + Math.sin(radians) * radius,
  };
};

export const pingWheelCirclePath = (radius: number) =>
  `M${PING_WHEEL_CENTER - radius} ${PING_WHEEL_CENTER}a${radius} ${radius} 0 1 0 ${radius * 2} 0a${radius} ${radius} 0 1 0 ${-radius * 2} 0`;

export const pingWheelWedgePath = (index: number, count: number) => {
  if (count === 1) {
    return `${pingWheelCirclePath(PING_WHEEL_OUTER)}${pingWheelCirclePath(PING_WHEEL_INNER)}`;
  }

  const step = 360 / count;
  const middle = getPingRingAngle(index, count);
  const start = middle - step / 2 + WEDGE_GAP_DEG;
  const end = middle + step / 2 - WEDGE_GAP_DEG;
  const largeArc = end - start > 180 ? 1 : 0;
  const outerStart = pingWheelPointAt(PING_WHEEL_OUTER, start);
  const outerEnd = pingWheelPointAt(PING_WHEEL_OUTER, end);
  const innerEnd = pingWheelPointAt(PING_WHEEL_INNER, end);
  const innerStart = pingWheelPointAt(PING_WHEEL_INNER, start);

  return [
    `M${outerStart.x} ${outerStart.y}`,
    `A${PING_WHEEL_OUTER} ${PING_WHEEL_OUTER} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
    `L${innerEnd.x} ${innerEnd.y}`,
    `A${PING_WHEEL_INNER} ${PING_WHEEL_INNER} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y}`,
    "Z",
  ].join("");
};
