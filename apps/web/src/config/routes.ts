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
      battle: (battleId: string) =>
        `${USER_BASE}/battle-panel/battles/${battleId}`,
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
    statsKills: (guildId: string) => `/${guildId}/stats/kills`,
    statsLoots: (guildId: string) => `/${guildId}/stats/loots`,
    statsNpcs: (guildId: string) => `/${guildId}/stats/npcs`,
    statsRanking: (guildId: string) => `/${guildId}/stats/ranking`,
    statsNpcKillers: (guildId: string, npcId: string) =>
      `/${guildId}/stats/npcs/${npcId}`,
    reservations: {
      base: (guildId: string) => `/${guildId}/reservations`,
      reservationId: (guildId: string, reservationId: string) =>
        `/${guildId}/reservations/${reservationId}`,
    },
    docs: {
      base: (guildId: string) => `/${guildId}/docs`,
      document: (guildId: string, docId: string) => `/${guildId}/docs/${docId}`,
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
      rule: (guildId: string, ruleId: string) =>
        `/${guildId}/notifications/${ruleId}`,
      channels: (guildId: string) => `/${guildId}/notifications/channels`,
      history: (guildId: string) => `/${guildId}/notifications/history`,
    },
    settings: {
      base: (guildId: string) => `/${guildId}/settings`,
      roles: (guildId: string) => `/${guildId}/settings/roles`,
      role: (guildId: string, roleId: string) =>
        `/${guildId}/settings/roles/${roleId}`,
      npcs: (guildId: string) => `/${guildId}/settings/npcs`,
      npc: (guildId: string, npcId: string) =>
        `/${guildId}/settings/npcs/${npcId}`,
      mapTemplates: (guildId: string) => `/${guildId}/settings/map-templates`,
      reservationsSettings: (guildId: string) =>
        `/${guildId}/settings/reservations`,
      announcement: (guildId: string) => `/${guildId}/settings/announcement`,
      members: (guildId: string) => `/${guildId}/settings/members`,
      member: (guildId: string, memberId: string) =>
        `/${guildId}/settings/members/${memberId}`,
      info: (guildId: string) => `/${guildId}/settings/info`,
      appearance: (guildId: string) => `/${guildId}/settings/appearance`,
      servers: (guildId: string) => `/${guildId}/settings/servers`,
    },
  },

  public: {
    battle: (battleId: string) => `/battles/${battleId}`,
    wrapped: (shareToken: string) => `/wrapped/${shareToken}`,
  },
} as const;

const ROUTE_SEGMENTS = {
  user: {
    base: "/@me",
    battlePanel: "/battle-panel",
    settings: "/settings",
    notifications: "/notifications",
    reservations: "/reservations",
    appearance: "/appearance",
    account: "/account",
    servers: "/servers",
  },
  guild: {
    timers: "/timers",
    reservations: "/reservations",
    docs: "/docs",
    stats: "/stats",
    statsKills: "/stats/kills",
    statsLoots: "/stats/loots",
    events: "/events",
    notifications: "/notifications",
    settings: "/settings",
    roles: "/roles",
    npcs: "/npcs",
    reservationsSettings: "/reservations",
    members: "/members",
    info: "/info",
    appearance: "/appearance",
    servers: "/servers",
    activityLogs: "/activity-logs",
    mapTemplates: "/map-templates",
  },
} as const;

export { ROUTES, ROUTE_SEGMENTS };
