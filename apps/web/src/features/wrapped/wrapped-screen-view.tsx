import type { ReactNode } from "react";
import { ListScreen } from "./screens/list-screen";
import { NumberScreen } from "./screens/number-screen";
import { RevealScreen } from "./screens/reveal-screen";
import { StatementScreen } from "./screens/statement-screen";
import { TitleScreen } from "./screens/title-screen";
import type { WrappedScreen } from "./wrapped-screen";

export const WrappedScreenView = ({
  screen,
  finale,
}: {
  screen: WrappedScreen;
  finale: ReactNode;
}) => {
  if (screen.kind === "statement") return <StatementScreen screen={screen} />;

  if (screen.kind === "number") return <NumberScreen screen={screen} />;

  if (screen.kind === "reveal") return <RevealScreen screen={screen} />;

  if (screen.kind === "list") return <ListScreen screen={screen} />;

  return <TitleScreen screen={screen} finale={finale} />;
};
