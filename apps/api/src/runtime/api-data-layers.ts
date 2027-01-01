import { UserThemesData } from "#src/users/user-themes-data";
import { UserEquipmentSetsData } from "#src/users/user-equipment-sets-data";
import {
  eventsData,
  eventsServicesLive,
  eventTimersLive,
} from "#src/runtime/features/events";
import {
  reservationData,
  reservationSharingData,
} from "#src/runtime/features/reservations";
import { EventHeroKillQueue } from "#src/runtime/queues/event-hero-kill";
import { MemberBulkRefreshQueue } from "#src/runtime/queues/member-bulk-refresh";
import { MemberRefreshQueue } from "#src/runtime/queues/member-refresh";
import { NotificationDispatchQueue } from "#src/runtime/queues/notification-dispatch";
import {
  guildConfigurationData,
  internalGuildsData,
  rolesData,
  guildDiscordSyncLive,
  guildContextLookup,
  accountGuildData,
} from "#src/runtime/features/guilds";
import { RabbitMessaging } from "@lootlog/messaging";
import { Effect, Layer } from "effect";
import { ApiDatabaseLive } from "#src/database/drizzle/database";
import { DocsData } from "#src/docs/docs-data";
import { GuildAnnouncementData } from "#src/guilds/guild-announcement-data";
import { LootlogConfigData } from "#src/lootlog-config/lootlog-config-data";
import { MapTemplatesData } from "#src/map-templates/map-templates-data";
import { SettingsData } from "#src/settings-documents/settings-data";
import {
  BullWorkers,
  RabbitConsumers,
  ScheduledJobs,
} from "#src/runtime/background/background-layers";
import { chatData } from "#src/runtime/features/chat";
import { characterAurasData } from "#src/runtime/features/character-auras";
import { userPlansDataLayer } from "#src/plans/user-plans";

const userPlansData = userPlansDataLayer.pipe(
  Layer.provide(characterAurasData),
);

import { guildOperatorData } from "#src/runtime/features/guild-operator";
import { platformFeaturesData } from "#src/runtime/features/platform-features";
import { messagingData } from "#src/runtime/features/messaging";
import { publicSystemData } from "#src/runtime/features/public-system";
import {
  readyRoomData,
  readyRoomPublications,
} from "#src/runtime/features/ready-room";
import { userLootlogConfigData } from "#src/runtime/features/user-settings";
import {
  recordsData,
  recordsServicesLive,
} from "#src/runtime/features/records";
import {
  notificationsData,
  notificationsServicesLive,
} from "#src/runtime/features/notifications";
import {
  memberReadData,
  membersData,
  memberServicesLive,
} from "#src/runtime/features/members";
import { MemberRefreshJobDataLive } from "#src/members/member-read.data-layer";
import { MyReservationsData } from "#src/reservations/reservations-data";
import { timersData } from "#src/runtime/features/timers";
import { heroRunsData } from "#src/runtime/features/hero-runs";
import { heroSightingsData } from "#src/runtime/features/hero-sightings";
import { bingoServicesLive } from "#src/runtime/features/bingo";

const coreDataLayers = Layer.mergeAll(
  MapTemplatesData.layerDatabase,
  UserThemesData.layerDatabase,
  UserEquipmentSetsData.layerDatabase,
  Layer.unwrap(Effect.map(RabbitMessaging, LootlogConfigData.layerDatabase)),
  SettingsData.layerDatabase,
  DocsData.layerDatabase,
  GuildAnnouncementData.layerDatabase,
  publicSystemData,
  internalGuildsData,
  messagingData,
  readyRoomData,
  chatData,
  characterAurasData,
  userPlansData,
  guildOperatorData,
  platformFeaturesData,
  userLootlogConfigData,
  rolesData,
  guildConfigurationData,
  reservationSharingData,
  reservationData,
  memberReadData,
  MemberRefreshJobDataLive,
  membersData,
  guildContextLookup,
  MyReservationsData.layerDatabase,
  timersData.pipe(Layer.provide(readyRoomData)),
  heroRunsData,
  heroSightingsData,
  recordsData,
  eventsData,
  notificationsData,
);

const apiQueues = Layer.mergeAll(
  EventHeroKillQueue.layer,
  MemberBulkRefreshQueue.layer,
  MemberRefreshQueue.layer,
  NotificationDispatchQueue.layer,
);

const withApiServices = <Provided, Failure, Required>(
  layer: Layer.Layer<Provided, Failure, Required>,
) =>
  layer.pipe(
    Layer.provide(notificationsServicesLive),
    Layer.provide(eventsServicesLive),
    Layer.provideMerge(accountGuildData),
    Layer.provide(guildDiscordSyncLive),
    Layer.provide(recordsServicesLive),
    Layer.provide(eventTimersLive),
    Layer.provide(memberServicesLive),
    Layer.provideMerge(bingoServicesLive),
    Layer.provide(apiQueues),
    Layer.provideMerge(ApiDatabaseLive),
  );

export const apiRequestDataLayers = withApiServices(coreDataLayers);

export const apiDataLayers = withApiServices(
  Layer.mergeAll(
    coreDataLayers,
    readyRoomPublications,
    BullWorkers,
    RabbitConsumers.pipe(Layer.provide(readyRoomData)),
    ScheduledJobs.pipe(Layer.provide(userPlansData)),
  ),
);
