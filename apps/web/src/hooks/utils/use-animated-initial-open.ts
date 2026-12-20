import { useEffect, useState } from "react";

export const useAnimatedInitialOpen = (open: boolean) => {
  const [hasMounted, setHasMounted] = useState(false);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync, react-doctor/rendering-hydration-no-flicker -- commits the dialog closed once before it opens so Base UI runs its enter transition
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect, react-hooks-js/set-state-in-effect, react-doctor/no-initialize-state -- the dialog must commit closed once before it opens, or Base UI skips its enter transition.
    setHasMounted(true);
  }, []);

  return open && hasMounted;
};
