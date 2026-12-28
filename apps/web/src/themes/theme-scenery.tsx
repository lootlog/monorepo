import { lazy, Suspense, useContext } from "react";
import { ThemeContext } from "@/contexts/theme-context";

const Garden = lazy(() =>
  import("./sakura/garden").catch(() => ({ default: () => <></> })),
);

const NavigationGarden = lazy(() =>
  import("./sakura/navigation-garden").catch(() => ({ default: () => <></> })),
);

const Vista = lazy(() =>
  import("./sakura/garden-vista").catch(() => ({ default: () => <></> })),
);

export function ThemeScenery({
  slot,
}: {
  slot: "navigation" | "heading" | "feed" | "pond" | "vista";
}) {
  const theme = useContext(ThemeContext);
  const settings = theme?.garden;
  const userId = theme?.interactiveTheme?.userId;

  if (!settings) return null;

  return (
    <Suspense fallback={null}>
      {slot === "vista" ? (
        <Vista settings={settings} />
      ) : slot === "navigation" && userId ? (
        <NavigationGarden key={userId} userId={userId} settings={settings} />
      ) : (
        <Garden settings={settings} slot={slot} />
      )}
    </Suspense>
  );
}
