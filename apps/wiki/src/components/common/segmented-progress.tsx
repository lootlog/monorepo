import { clamp } from "es-toolkit";

type SegmentedProgressProps = {
  label: string;
  segmentCount: number;
  share: number;
};

export function SegmentedProgress({
  label,
  segmentCount,
  share,
}: SegmentedProgressProps) {
  const count = Math.max(1, segmentCount);

  const segments = Array.from({ length: count }, (_, index) =>
    clamp(share * count - index, 0, 1),
  );

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
      className="flex gap-1"
    >
      {segments.map((fill, index) => (
        <span
          key={index}
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
        >
          <span
            className="block h-full rounded-full bg-primary transition-[width] duration-500 ease-out motion-reduce:transition-none"
            style={{ width: `${fill * 100}%` }}
          />
        </span>
      ))}
    </div>
  );
}
