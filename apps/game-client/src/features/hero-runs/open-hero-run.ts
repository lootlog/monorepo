import { getHeroSightingKey } from "@lootlog/domain/hero-sightings";
import { useWindowsStore } from "@/store/windows.store";
import { addPickedHero, focusHeroRun } from "./hero-runs.store";

export const openHeroRun = ({ name, lvl }: { name: string; lvl: number }) => {
  const key = getHeroSightingKey(name);

  addPickedHero({ key, name, lvl });
  focusHeroRun(key);
  useWindowsStore.getState().openAndFocus("hero-runs");
};
