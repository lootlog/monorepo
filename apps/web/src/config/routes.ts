import { WEB_SIGN_IN_PATH } from "@lootlog/domain/public-sites";

const USER_BASE = "/@me";

const ROUTES = {
  signin: WEB_SIGN_IN_PATH,
  init: "/init",

  user: {
    base: USER_BASE,
    dashboard: USER_BASE,
    statistics: `${USER_BASE}/statistics`,
    reservations: `${USER_BASE}/reservations`,
    battlePanel: {
      base: `${USER_BASE}/battle-panel`,
      statistics: `${USER_BASE}/battle-panel/statistics`,
      opponents: `${USER_BASE}/battle-panel/opponents`,
      abyss: `${USER_BASE}/battle-panel/abyss`,
      playerVsPlayer: (myId: string, opponentId: string) =>
        `${USER_BASE}/battle-panel/statistics/player-vs-player/${myId}/${opponentId}`,
    },
    settings: {
      base: `${USER_BASE}/settings`,
      appearance: `${USER_BASE}/settings/appearance`,
      newTheme: `${USER_BASE}/settings/appearance/themes/new`,
      theme: (themeId: string) =>
        `${USER_BASE}/settings/appearance/themes/${themeId}`,
      sharedTheme: (shareToken: string) =>
        `${USER_BASE}/settings/appearance/import/${shareToken}`,
      account: `${USER_BASE}/settings/account`,
      servers: `${USER_BASE}/settings/servers`,
    },
    notifications: {
      base: `${USER_BASE}/notifications`,
    },
    whatsNew: `${USER_BASE}/whats-new`,
    wrapped: `${USER_BASE}/wrapped`,
  },

  guild: {
    base: (guildId: string) => `/${guildId}`,
    lootlog: (guildId: string) => `/${guildId}`,
    timers: (guildId: string) => `/${guildId}/timers`,
    heroSightings: (guildId: string) => `/${guildId}/hero-sightings`,
    stats: (guildId: string) => `/${guildId}/stats`,
    wrapped: (guildId: string) => `/${guildId}/wrapped`,
    statsNpcs: (guildId: string) => `/${guildId}/stats/npcs`,
    statsRanking: (guildId: string) => `/${guildId}/stats/ranking`,
    reservations: {
      base: (guildId: string) => `/${guildId}/reservations`,
    },
    docs: {
      base: (guildId: string) => `/${guildId}/docs`,
    },
    activityLogs: (guildId: string) => `/${guildId}/activity-logs`,
    events: (guildId: string) => `/${guildId}/events`,
    bingo: {
      base: (guildId: string) => `/${guildId}/bingo`,
      board: (guildId: string, boardId: string) =>
        `/${guildId}/bingo/${boardId}`,
      edit: (guildId: string, boardId: string) =>
        `/${guildId}/bingo/${boardId}/edit`,
    },
    notifications: {
      base: (guildId: string) => `/${guildId}/notifications`,
      create: (guildId: string) => `/${guildId}/notifications/create`,
      channels: (guildId: string) => `/${guildId}/notifications/channels`,
      history: (guildId: string) => `/${guildId}/notifications/history`,
    },
    settings: {
      base: (guildId: string) => `/${guildId}/settings`,
      roles: (guildId: string) => `/${guildId}/settings/roles`,
      npcs: (guildId: string) => `/${guildId}/settings/npcs`,
      mapTemplates: (guildId: string) => `/${guildId}/settings/map-templates`,
      reservationsSettings: (guildId: string) =>
        `/${guildId}/settings/reservations`,
      announcement: (guildId: string) => `/${guildId}/settings/announcement`,
      members: (guildId: string) => `/${guildId}/settings/members`,
      info: (guildId: string) => `/${guildId}/settings/info`,
    },
  },

  public: {
    wrapped: (shareToken: string) => `/wrapped/${shareToken}`,
  },
} as const;

const ROUTE_SEGMENTS = {
  user: {
    base: USER_BASE,
    settings: "/settings",
    appearance: "/appearance",
    account: "/account",
    servers: "/servers",
  },
  guild: {
    stats: "/stats",
  },
} as const;

export { ROUTES, ROUTE_SEGMENTS };
