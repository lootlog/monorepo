import { cn } from "cn";
import { HERO_ROW_CLASS } from "@/features/guild/hero-sightings/hero-sighting-layout";

export const HERO_RUN_ROW_CLASS = cn(
  HERO_ROW_CLASS,
  "grid-cols-[2.25rem_minmax(0,1fr)_auto] gap-y-1",
  "xl:grid-cols-[2.25rem_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.9fr)_11rem]",
);
