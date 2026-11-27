const segmentState = (segment: number, current: number) => {
  if (segment < current) return "done";

  return segment === current ? "now" : undefined;
};

export const WrappedProgress = ({
  current,
  total,
  onElapsed,
}: {
  current: number;
  total: number;
  onElapsed: () => void;
}) => (
  <div className="prog" aria-hidden="true">
    {Array.from({ length: total }, (_, segment) => (
      <i key={segment} className={segmentState(segment, current)}>
        <b onAnimationEnd={segment === current ? onElapsed : undefined} />
      </i>
    ))}
  </div>
);
