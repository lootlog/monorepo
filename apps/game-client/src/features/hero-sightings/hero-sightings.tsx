import { HeroSightingsWindow } from "@/features/hero-sightings/hero-sightings-window";
import { useHeroSightingsSocket } from "@/features/hero-sightings/hooks/use-hero-sightings-socket";
import { useSelectedLootlogWorld } from "@/hooks/use-selected-lootlog-guild";
import { useHeroSightings } from "@/hooks/api/use-hero-sightings";
import { useWindowOpen } from "@/hooks/ui/use-window-open";
import { useWindowPresence } from "@/hooks/ui/use-window-presence";

export const HeroSightings = () => {
  useHeroSightingsSocket();

  const { world } = useSelectedLootlogWorld();
  useHeroSightings(world);

  const open = useWindowOpen("hero-sightings");
  const { shouldRender } = useWindowPresence(open);

  return shouldRender ? <HeroSightingsWindow isOpen={open} /> : null;
};
