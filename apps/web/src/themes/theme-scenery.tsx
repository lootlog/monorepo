import { lazy, Suspense, useContext } from "react";
import { ThemeContext } from "@/contexts/theme-context";

const Garden = lazy(() =>
  import("./sakura/garden").catch(() => ({ default: () => <></> })),
);

const Vista = lazy(() =>
  import("./sakura/garden-vista").catch(() => ({ default: () => <></> })),
);

export function ThemeScenery({
  slot,
}: {
  slot: "navigation" | "heading" | "feed" | "pond" | "vista";
}) {
  const settings = useContext(ThemeContext)?.garden;

  if (!settings) return null;

  return (
    <Suspense fallback={null}>
      {slot === "vista" ? (
        <Vista settings={settings} />
      ) : (
        <Garden settings={settings} slot={slot} />
      )}
    </Suspense>
  );
}
