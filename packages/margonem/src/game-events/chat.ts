export type ChatEventMsg = {
  id?: number;
  msg?: string;
  style?: number;
  ts?: number;
};

export type ChatEvent = {
  channels: {
    system?: { archivedIds?: unknown; msg?: ChatEventMsg[] };
  };
};
