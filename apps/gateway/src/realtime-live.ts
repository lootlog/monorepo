import { Layer } from "effect";
import { OnlineHistories } from "#src/realtime/online-history";
import { Auth } from "#src/auth/auth-service";
import { ProofVerifier } from "#src/auth/margonem-proof";
import { Guilds } from "#src/guilds/guild-store";
import { Background } from "#src/platform/background-tasks";
import { GatewayRedis } from "#src/platform/redis-store";
import { Activity } from "#src/rabbit/activity-publisher";
import { Coverage } from "#src/rabbit/coverage-publisher";
import { Commands } from "#src/realtime/command-handler";
import { Ingress } from "#src/realtime/command-ingress";
import { CommandAdmissions } from "#src/realtime/command-admission";
import { AirTags } from "#src/realtime/air-tag-service";
import { MapPings } from "#src/realtime/map-ping-service";
import { BattlePings } from "#src/realtime/battle-ping-service";
import { LootSplits } from "#src/realtime/loot-split-service";
import { NpcPresence } from "#src/realtime/npc-presence-service";
import { Presence } from "#src/realtime/presence-store";
import { Hub } from "#src/realtime/realtime-hub";

const PlatformLive = GatewayRedis.layer.pipe(
  Layer.provideMerge(Background.layer),
);

const DependenciesLive = Layer.mergeAll(
  Auth.layer,
  ProofVerifier.layer,
  Coverage.layer,
  Activity.layer,
  OnlineHistories.layer,
  Guilds.layer,
  CommandAdmissions.layer,
).pipe(Layer.provideMerge(Hub.layer), Layer.provideMerge(PlatformLive));

const FeaturesLive = Layer.mergeAll(
  Presence.layer,
  MapPings.layer,
  BattlePings.layer,
  LootSplits.layer,
  AirTags.layer,
  NpcPresence.layer,
).pipe(Layer.provideMerge(DependenciesLive));

export const RealtimeLive = Ingress.layer.pipe(
  Layer.provideMerge(Commands.layer),
  Layer.provideMerge(FeaturesLive),
);
