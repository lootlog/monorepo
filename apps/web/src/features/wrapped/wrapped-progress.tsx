import { cssVariables } from "./css-variables";

const segmentState = (segment: number, current: number) => {
  if (segment < current) return "done";

  return segment === current ? "now" : undefined;
};

export const WrappedProgress = ({
  current,
  total,
  seconds,
  onElapsed,
}: {
  current: number;
  total: number;
  seconds: number;
  onElapsed: () => void;
}) => (
  <div
    className="prog"
    aria-hidden="true"
    style={cssVariables({ "--seconds": `${seconds}s` })}
  >
    {Array.from({ length: total }, (_, segment) => (
      <i key={segment} className={segmentState(segment, current)}>
        {segment === current && seconds > 0 && <b onAnimationEnd={onElapsed} />}
      </i>
    ))}
  </div>
);
