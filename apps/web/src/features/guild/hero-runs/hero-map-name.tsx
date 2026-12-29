export const HeroMapName = ({
  name,
  spots,
}: {
  name: string;
  spots: readonly (readonly number[])[] | undefined;
}) => (
  <span className="min-w-0 wrap-anywhere">
    {name}
    {spots?.map(([x, y]) => (
      <span
        key={`${x}:${y}`}
        className="ml-1 inline-block whitespace-nowrap text-muted-foreground tabular-nums"
      >
        ({x}, {y})
      </span>
    ))}
  </span>
);
