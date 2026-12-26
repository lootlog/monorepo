import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { getStartupScreen, subscribeToStartupExit } from "@/lib/startup-screen";

export function StartupArtwork({ children }: { children: ReactNode }) {
  const screen = useSyncExternalStore(subscribeToStartupExit, getStartupScreen);

  return screen ? createPortal(children, screen) : null;
}
