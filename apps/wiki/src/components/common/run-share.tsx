type RunShareProps = {
  share: number;
  phase: string;
};

export function RunShare({ share, phase }: RunShareProps) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-6xl leading-none font-semibold tracking-tight tabular-nums">
        {Math.round(share * 100)}
        <span className="ml-1 text-3xl font-medium text-muted-foreground">
          %
        </span>
      </p>
      <p aria-live="polite" className="text-base text-pretty">
        {phase}
      </p>
    </div>
  );
}
