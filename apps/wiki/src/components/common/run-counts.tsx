type RunCountsProps = {
  counts: ReadonlyArray<readonly [label: string, value: string]>;
};

export function RunCounts({ counts }: RunCountsProps) {
  return (
    <dl className="flex flex-wrap gap-x-10 gap-y-4">
      {counts.map(([label, value]) => (
        <div key={label} className="flex flex-col gap-1">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="text-lg leading-none font-semibold tabular-nums">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
