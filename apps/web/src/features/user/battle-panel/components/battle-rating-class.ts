export const battleRatingClass = (delta: number) => {
  if (delta === 0) return "text-muted-foreground";

  return delta > 0 ? "text-signal-ready" : "text-destructive";
};
