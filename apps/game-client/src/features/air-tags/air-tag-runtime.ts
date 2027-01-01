import type { AirTagSubscriptionAck } from "@lootlog/protocol/realtime";
import type { AccessPolicySnapshot } from "@lootlog/protocol/realtime/access-policy";
import { useGameStore } from "@/store/game.store";
import { canReadPresence } from "@/lib/online-players-presence";
import { getSocket, type AccessUpdate } from "@/lib/socket";
import {
  AIR_TAG_STANDBY_TAKEOVER_MS,
  isAirTagScopeUpdateEvent,
  type AirTagObservationBatch,
  type AirTagScopeUpdateEvent,
  type AirTagSubscriptionPayload,
} from "@lootlog/schema/air-tag";
import {
  AIR_TAG_BATCH_INTERVAL_MS,
  airTagObservationController,
} from "./air-tag-observation-controller";
import { airTagReceiveController } from "./air-tag-receive-controller";

interface AirTagRuntimeState {
  enabled: boolean;
  connected: boolean;
  joined: boolean;
}

const readableGuilds = ({
  organizations: guilds,
}: AccessPolicySnapshot): Set<string> =>
  new Set(
    guilds.flatMap((guild) =>
      canReadPresence(guild) ? [guild.organizationId] : [],
    ),
  );

export class AirTagRuntime {
  private state: AirTagRuntimeState = {
    enabled: false,
    connected: false,
    joined: false,
  };
  private allowedGuilds: ReadonlySet<string> | undefined;
  private readonly pendingGuilds = new Set<string>();
  private policyRefreshTimer: ReturnType<typeof setTimeout> | null = null;

  configure(nextState: Omit<AirTagRuntimeState, "enabled">): void {
    const previousState = this.state;
    const wasPublishing = this.isPublishing(previousState);
    const nextEnabled = useGameStore.getState().game?.interface === "ni";

    this.state = { ...nextState, enabled: nextEnabled };
    const isPublishing = this.isPublishing(this.state);

    if (wasPublishing && !nextEnabled) {
      this.emitSubscription({
        requestId: crypto.randomUUID(),
        enabled: false,
      });
    }

    airTagObservationController.configure({
      enabled: nextEnabled,
      canPublish: isPublishing,
      mapId: this.getCurrentMapId(),
      publisher: this.publishObservations,
      onLeftMap: (targetId) => airTagReceiveController.hideDeparted(targetId),
      isReportedByOthers: (targetId, now) =>
        airTagReceiveController.isReportedByOthers(
          targetId,
          now,
          AIR_TAG_STANDBY_TAKEOVER_MS,
        ),
    });

    if (!nextEnabled) {
      airTagReceiveController.clear();

      return;
    }

    if (!isPublishing) {
      this.cancelPolicyRefresh();

      return;
    }

    if (!wasPublishing) {
      const policy = getSocket().getAccessPolicy?.();

      if (policy) {
        this.allowedGuilds = readableGuilds(policy);
        airTagReceiveController.retainGuilds(this.allowedGuilds);
      }

      this.subscribeCurrentMap(undefined, previousState.enabled);
    }
  }

  handleMapChange(mapId: number): void {
    airTagObservationController.resetForMap(mapId);
    airTagReceiveController.clear();

    if (this.isPublishing(this.state)) {
      this.subscribeCurrentMap(mapId);
    }
  }

  handlePermissionsUpdated(payload: AccessUpdate): void {
    const allowed = readableGuilds(payload.accessPolicy);

    const previous = this.allowedGuilds;
    this.allowedGuilds = allowed;
    airTagReceiveController.retainGuilds(allowed);

    for (const guildId of this.pendingGuilds) {
      if (!allowed.has(guildId)) this.pendingGuilds.delete(guildId);
    }

    let addedGuild = false;

    for (const guildId of allowed) {
      const expanded = previous
        ? !previous.has(guildId)
        : payload.changes.some(
            (change) =>
              change.organizationId === guildId &&
              change.areas.includes("presence") &&
              change.expanded,
          );

      if (expanded) {
        addedGuild = true;
        this.pendingGuilds.add(guildId);
      }
    }

    if (this.pendingGuilds.size === 0) {
      this.cancelPolicyRefresh();

      return;
    }

    if (this.isPublishing(this.state) && addedGuild) {
      this.schedulePolicySubscription();
    }
  }

  handleScopeUpdate(event: AirTagScopeUpdateEvent): void {
    airTagReceiveController.handleScopeUpdate(event);

    if (
      isAirTagScopeUpdateEvent(event) &&
      event.unreportedTargetIds?.length &&
      event.mapId === this.getCurrentMapId() &&
      event.world === useGameStore.getState().game?.world
    )
      airTagObservationController.takeOver(event.unreportedTargetIds);
  }

  shutdown(): void {
    this.cancelPolicyRefresh();
    this.pendingGuilds.clear();
    this.allowedGuilds = undefined;
    airTagReceiveController.retainGuilds();

    if (this.isPublishing(this.state)) {
      this.emitSubscription({
        requestId: crypto.randomUUID(),
        enabled: false,
      });
    }

    this.state = { enabled: false, connected: false, joined: false };
    airTagObservationController.clear();
    airTagReceiveController.clear();
  }

  handlePresencePublished(guildIds: readonly string[]): void {
    if (
      this.policyRefreshTimer === null ||
      !guildIds.some((id) => this.pendingGuilds.has(id))
    )
      return;
    this.subscribeCurrentMap(undefined, true);
  }

  private cancelPolicyRefresh(): void {
    if (this.policyRefreshTimer !== null) clearTimeout(this.policyRefreshTimer);
    this.policyRefreshTimer = null;
  }

  private schedulePolicySubscription(): void {
    this.cancelPolicyRefresh();
    this.policyRefreshTimer = setTimeout(() => {
      this.policyRefreshTimer = null;
      this.subscribeCurrentMap(undefined, true);
    }, 5_000);
  }

  private subscribeCurrentMap(
    mapIdOverride?: number,
    preserveScopes = false,
  ): void {
    const mapId = mapIdOverride ?? this.getCurrentMapId();

    if (mapId === null || !this.isPublishing(this.state)) return;

    this.cancelPolicyRefresh();
    this.pendingGuilds.clear();

    const requestId = crypto.randomUUID();
    airTagReceiveController.beginSubscription(
      requestId,
      useGameStore.getState().game?.world ?? "unknown",
      mapId,
      preserveScopes,
    );
    this.emitSubscription(
      {
        requestId,
        enabled: true,
        expectedMapId: mapId,
      },
      (acknowledgement) => {
        airTagReceiveController.applySubscriptionAck(acknowledgement);
      },
    );
  }

  private emitSubscription(
    payload: AirTagSubscriptionPayload,
    acknowledgement: (
      response: typeof AirTagSubscriptionAck.Type,
    ) => void = () => {},
  ): void {
    void getSocket()
      .request("air-tag.subscription", payload)
      .then(acknowledgement)
      .catch(() => undefined);
  }

  private readonly publishObservations = (
    batch: AirTagObservationBatch,
  ): void => {
    if (!this.isPublishing(this.state)) return;
    const socket = getSocket();

    if (batch.observations.length === 0 && !batch.departures?.length) return;

    void socket
      .request("air-tag.observation", batch)
      .then((acknowledgement) => {
        if (acknowledgement.status === "accepted") {
          airTagObservationController.applyAcknowledgement(
            batch,
            acknowledgement.standbyTargetIds ?? [],
          );

          return;
        }

        if (acknowledgement.code === "rate-limited")
          airTagObservationController.retry(
            batch,
            acknowledgement.retryAfterMs ?? AIR_TAG_BATCH_INTERVAL_MS,
          );
      })
      .catch(() => undefined);
  };

  private getCurrentMapId(): number | null {
    const mapId = useGameStore.getState().game?.map.id;

    return mapId !== undefined && Number.isInteger(mapId) ? mapId : null;
  }

  private isPublishing(state: AirTagRuntimeState): boolean {
    return state.enabled && state.connected && state.joined;
  }
}

export const airTagRuntime = new AirTagRuntime();
