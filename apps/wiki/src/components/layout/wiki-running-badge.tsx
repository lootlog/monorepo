import { LiveDot } from "@/components/common/live-dot";

type WikiRunningBadgeProps = {
  share: number;
  label: string;
};

export function WikiRunningBadge({ share, label }: WikiRunningBadgeProps) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-primary/12 py-px pr-1.5 pl-0.5 text-xs font-semibold text-primary tabular-nums">
      <LiveDot className="size-3.5" />
      <span aria-hidden="true">{share}%</span>{" "}
      <span className="sr-only">{label}</span>
    </span>
  );
}
