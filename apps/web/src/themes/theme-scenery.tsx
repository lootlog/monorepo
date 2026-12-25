import { lazy, Suspense, useContext } from "react";
import { ThemeContext } from "@/contexts/theme-context";

const Garden = lazy(() =>
  import("./sakura/garden").catch(() => ({ default: () => <></> })),
);

export function ThemeScenery({
  slot,
}: {
  slot: "navigation" | "heading" | "feed";
}) {
  const settings = useContext(ThemeContext)?.garden;

  if (!settings) return null;

  return (
    <Suspense fallback={null}>
      <Garden settings={settings} slot={slot} />
    </Suspense>
  );
}
