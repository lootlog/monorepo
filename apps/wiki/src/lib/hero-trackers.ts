const HERO_TRACKERS_EVENT = /^Dzień (?!.*\b\d{4}\b)/;

export const isHeroTrackersEvent = (label: string) =>
  HERO_TRACKERS_EVENT.test(label);
