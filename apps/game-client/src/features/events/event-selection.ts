export type EventTargetRef = {
  guildId: string;
  world: string;
  eventId: string;
  heroId: string;
};

export type Monster = EventTargetRef & {
  id: string;
  name: string;
  eventName: string;
};
