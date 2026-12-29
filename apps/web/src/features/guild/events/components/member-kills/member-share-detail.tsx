import { clamp } from "es-toolkit";

export const MemberShareDetail = ({
  share,
  label,
}: {
  share: number;
  label: string;
}) => (
  <span className="flex min-w-0 items-center gap-2">
    <span
      aria-hidden
      className="relative @max-[16rem]:hidden h-1.5 w-12 shrink-0 overflow-hidden rounded-full bg-muted"
    >
      <span
        className="absolute inset-y-0 left-0 rounded-full bg-primary"
        style={{ width: `${clamp(share, 0, 100)}%` }}
      />
    </span>
    <span>{label}</span>
  </span>
);
