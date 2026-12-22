import { Layer } from "effect";
import { ChatHandlers } from "./chat/chat.handlers.js";
import { DocsHandlers } from "./docs/docs.handlers.js";
import { EventsHandlers } from "./events/events.handlers.js";
import { GlobalChatHandlers } from "./global-chat/global-chat.handlers.js";
import { GuildStatsCardHandlers } from "./guild-stats-card/guild-stats-card.handlers.js";
import { GuildsHandlers } from "./guilds/guilds.handlers.js";
import { HealthHandlers } from "./health/health.handlers.js";
import { KillsHandlers } from "./kills/kills.handlers.js";
import { LootsHandlers } from "./loots/loots.handlers.js";
import { LootlogConfigHandlers } from "./lootlog-config/lootlog-config.handlers.js";
import { MapsHandlers } from "./maps/maps.handlers.js";
import { MapTemplatesHandlers } from "./map-templates/map-templates.handlers.js";
import { MembersHandlers } from "./members/members.handlers.js";
import { MessagingHandlers } from "./messaging/messaging.handlers.js";
import { NotificationsHandlers } from "./notifications/notifications.handlers.js";
import { PartyReadyRoomHandlers } from "./party-ready-room/party-ready-room.handlers.js";
import { PreferencesHandlers } from "./preferences/preferences.handlers.js";
import { PublicGuildStatsCardHandlers } from "./public-guild-stats-card/public-guild-stats-card.handlers.js";
import { PublicWrappedHandlers } from "./public-wrapped/public-wrapped.handlers.js";
import { ReservationSharingHandlers } from "./reservation-sharing/reservation-sharing.handlers.js";
import { ReservationsHandlers } from "./reservations/reservations.handlers.js";
import { RolesHandlers } from "./roles/roles.handlers.js";
import { TimersHandlers } from "./timers/timers.handlers.js";
import { HeroRunsHandlers } from "./hero-runs/hero-runs.handlers.js";
import { HeroSightingsHandlers } from "./hero-sightings/hero-sightings.handlers.js";
import { UserLootlogConfigHandlers } from "./user-lootlog-config/user-lootlog-config.handlers.js";
import { UsersHandlers } from "./users/users.handlers.js";
import { UserThemesHandlers } from "./user-themes/user-themes.handlers.js";
import { UserEquipmentSetsHandlers } from "./user-equipment-sets/user-equipment-sets.handlers.js";
import { CharacterAurasHandlers } from "./character-auras/character-auras.handlers.js";
import { BingoHandlers } from "./bingo/bingo.handlers.js";

export const LootlogApiHandlers = Layer.mergeAll(
  UsersHandlers,
  MembersHandlers,
  GuildsHandlers,
  RolesHandlers,
  TimersHandlers,
  HeroRunsHandlers,
  HeroSightingsHandlers,
  UserLootlogConfigHandlers,
  PreferencesHandlers,
  LootsHandlers,
  LootlogConfigHandlers,
  HealthHandlers,
  ChatHandlers,
  GlobalChatHandlers,
  ReservationsHandlers,
  ReservationSharingHandlers,
  NotificationsHandlers,
  MessagingHandlers,
  PartyReadyRoomHandlers,
  EventsHandlers,
  MapsHandlers,
  MapTemplatesHandlers,
  KillsHandlers,
  GuildStatsCardHandlers,
  PublicGuildStatsCardHandlers,
  PublicWrappedHandlers,
  DocsHandlers,
  UserThemesHandlers,
  UserEquipmentSetsHandlers,
  CharacterAurasHandlers,
  BingoHandlers,
);
