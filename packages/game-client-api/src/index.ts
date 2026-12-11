import type { NpcTypeEnum as NpcType } from "@lootlog/schema/npc-type";

export type PublicUser = {
  avatar?: string;
  banner?: string;
  discriminator: string;
  globalName: string;
  id: string;
  username: string;
};

export type PublicMember = {
  id: number;
  userId: string;
  guildId: string;
  avatar?: string | null;
  type: string;
  name: string;
  user?: PublicUser;
  roles?: {
    position: number | null;
    color: number | null;
  }[];
};

export type PublicNpc = {
  id: number;
  name: string;
  lvl: number;
  prof: string;
  icon: string;
  wt: number;
  type: NpcType;
  location?: string;
  margonemType: number;
};

export type PublicGuild = {
  id: string;
  name: string;
  icon: string | null;
  vanityUrl?: string;
};

export type PublicTimer = {
  timerKey: string;
  npcId: number;
  npc: PublicNpc;
  member: PublicMember;
  members?: PublicMember[];
  world: string;
  guildId: string;
  minSpawnTime: string;
  maxSpawnTime: string;
  entranceClosesAt: string | null;
  updatedAt: string | null;
  isCustomTime?: boolean;
  isPending?: boolean;
  wasReset?: boolean;
};

export type PublicSocketState = {
  connected: boolean;
  joined: boolean;
  joinedGuilds: string[];
};

export type PublicOnlinePlayer = {
  world: string;
  name: string;
  lvl: number;
  icon: string;
  prof: string;
  clan?: {
    id?: number;
    name?: string;
    rank?: number;
  };
  location?: {
    x?: number;
    y?: number;
    map: string;
  };
  mapName?: string;
  isAfk: boolean;
  margonemAccountVerified?: boolean;
  member?: {
    name: string;
  };
  updatedAt?: number;
};

export type PublicOnlinePlayers = PublicOnlinePlayer[];

export type PublicOnlinePlayersResult =
  | {
      status: "success";
      players: PublicOnlinePlayers;
    }
  | {
      status: "forbidden";
      code: "ONLINE_PLAYERS_ACCESS_DENIED";
    };

export type PublicAirTag = {
  nickname: string;
  lvl?: number;
  prof?: string;
  clan?: {
    id: number;
    name: string;
  };
  x: number;
  y: number;
  stasis?: boolean;
  observedAt: number;
};

export type PublicOnlinePlayersChangedEvent = {
  guildId: string;
  world: string;
} & PublicOnlinePlayersResult;

export type ApiEventMap = {
  ready: void;
  "guilds:changed": PublicGuild[] | undefined;
  "timers:changed": {
    world: string;
    guildId: string;
    timers: PublicTimer[];
  };
  "online-players:changed": PublicOnlinePlayersChangedEvent;
  "socket:state-changed": PublicSocketState;
  "air-tags:changed": void;
};

export type ApiEventName = keyof ApiEventMap;

export interface LootlogGameClientApi {
  readonly apiVersion: 2;
  readonly ready: boolean;
  getGuilds(): PublicGuild[] | undefined;
  getTimers(options?: { world?: string }): PublicTimer[] | undefined;
  getOnlinePlayers(options: {
    guildId: string;
    world: string;
  }): Promise<PublicOnlinePlayersResult>;
  getSocketState(): PublicSocketState;
  getAirTags(): PublicAirTag[];
  subscribe<E extends ApiEventName>(
    eventName: E,
    listener: (payload: ApiEventMap[E]) => void,
  ): () => void;
}
