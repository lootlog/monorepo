import type { SubscriptionScope } from "@lootlog/protocol/realtime";
import type { FederatedRealtimeMessage } from "#src/platform/redis-store";
import type { GatewaySocket, SessionData } from "#src/realtime/session";

type Scope = SubscriptionScope;

const scopeValues = (scope: Scope) => [
  scope.topic,
  scope.organizationId,
  scope.eventId,
  scope.world,
  scope.mapId,
];

export const getScopeKey = (scope: Scope): string =>
  JSON.stringify(scopeValues(scope));

const getIdentityAudienceKey = (kind: "user" | "discord", id: string): string =>
  JSON.stringify([kind, id]);

const getLocationAudienceKey = (
  platform: SessionData["platform"],
  world: string,
  mapId: number,
): string => JSON.stringify(["recipient-location", platform, world, mapId]);

const scopeAudienceKeys = new WeakMap<Scope, string[]>();

const matchingScopeAudienceKeys = (scope: Scope): string[] => {
  const cached = scopeAudienceKeys.get(scope);

  if (cached) return cached;
  const values = scopeValues(scope);
  const audienceKeys: string[] = [];

  const expand = (index: number): void => {
    if (index === values.length) {
      audienceKeys.push(JSON.stringify(values));

      return;
    }

    const value = values[index];

    if (value !== undefined) {
      values[index] = undefined;
      expand(index + 1);
      values[index] = value;
    }

    expand(index + 1);
  };

  expand(1);
  scopeAudienceKeys.set(scope, audienceKeys);

  return audienceKeys;
};

export class RealtimeAudiences {
  private readonly audiences = new Map<string, Set<GatewaySocket>>();
  private readonly indexedScopes = { "map.air-tags": new Map<string, Scope>() };
  private readonly locationKeys = new WeakMap<GatewaySocket, string>();

  addSession(socket: GatewaySocket): void {
    for (const key of this.identityKeys(socket.data)) this.add(key, socket);

    for (const [key, scope] of socket.data.subscriptions)
      this.addScope(key, scope, socket);
  }

  removeSession(socket: GatewaySocket): void {
    for (const key of this.identityKeys(socket.data)) this.remove(key, socket);

    for (const [key, scope] of socket.data.subscriptions)
      this.removeScope(key, scope, socket);
    this.removeLocation(socket);
  }

  addScope(key: string, scope: Scope, socket: GatewaySocket): void {
    this.add(key, socket);

    if (scope.topic === "map.air-tags")
      this.indexedScopes[scope.topic].set(key, scope);
  }

  removeScope(key: string, scope: Scope, socket: GatewaySocket): void {
    this.remove(key, socket);

    if (scope.topic === "map.air-tags" && !this.audiences.has(key))
      this.indexedScopes[scope.topic].delete(key);
  }

  setLocation(
    socket: GatewaySocket,
    location: { readonly world: string; readonly mapId: number } | undefined,
  ): void {
    const nextKey =
      location === undefined
        ? undefined
        : getLocationAudienceKey(
            socket.data.platform,
            location.world,
            location.mapId,
          );

    if (this.locationKeys.get(socket) === nextKey) return;
    this.removeLocation(socket);

    if (nextKey !== undefined) {
      this.add(nextKey, socket);
      this.locationKeys.set(socket, nextKey);
    }
  }

  scopeAudiences(scope: Scope): Set<GatewaySocket>[] {
    return this.lookup(matchingScopeAudienceKeys(scope));
  }

  private lookup(keys: string[]): Set<GatewaySocket>[] {
    const audiences: Set<GatewaySocket>[] = [];

    for (const key of keys) {
      const audience = this.audiences.get(key);

      if (audience) audiences.push(audience);
    }

    return audiences;
  }

  socketsForUser(userId: string): ReadonlyArray<GatewaySocket> {
    return [
      ...(this.audiences.get(getIdentityAudienceKey("user", userId)) ?? []),
    ];
  }

  localScopes(topic: keyof typeof this.indexedScopes): Scope[] {
    return Array.from(this.indexedScopes[topic].values());
  }

  candidates(message: FederatedRealtimeMessage): ReadonlySet<GatewaySocket> {
    const keys: string[] = [];

    if (message.userId !== undefined)
      keys.push(getIdentityAudienceKey("user", message.userId));

    if (message.discordId !== undefined)
      keys.push(getIdentityAudienceKey("discord", message.discordId));

    if (message.scope) keys.push(...matchingScopeAudienceKeys(message.scope));

    if (message.scopes) {
      for (const scope of message.scopes)
        keys.push(...matchingScopeAudienceKeys(scope));
    }

    const audiences = this.lookup(keys);

    if (
      message.recipientPlatform !== undefined &&
      message.recipientWorld !== undefined &&
      message.recipientMapId !== undefined
    ) {
      const location = this.audiences.get(
        getLocationAudienceKey(
          message.recipientPlatform,
          message.recipientWorld,
          message.recipientMapId,
        ),
      );

      const candidates = new Set<GatewaySocket>();

      if (!location) return candidates;

      const audienceSize = audiences.reduce(
        (size, audience) => size + audience.size,
        0,
      );

      if (location.size < audienceSize) {
        for (const socket of location) {
          if (audiences.some((audience) => audience.has(socket)))
            candidates.add(socket);
        }
      } else {
        for (const audience of audiences) {
          for (const socket of audience) {
            if (location.has(socket)) candidates.add(socket);
          }
        }
      }

      return candidates;
    }

    const [first, ...others] = audiences;

    if (!first) return new Set();

    if (others.length === 0) return first;
    const candidates = new Set(first);

    for (const audience of others) {
      for (const socket of audience) candidates.add(socket);
    }

    return candidates;
  }

  private identityKeys(session: SessionData): string[] {
    return [
      getIdentityAudienceKey("user", session.userId),
      getIdentityAudienceKey("discord", session.discordId),
    ];
  }

  private add(key: string, socket: GatewaySocket): void {
    let audience = this.audiences.get(key);

    if (!audience) {
      audience = new Set();
      this.audiences.set(key, audience);
    }

    audience.add(socket);
  }

  private remove(key: string, socket: GatewaySocket): void {
    const audience = this.audiences.get(key);

    if (!audience) return;
    audience.delete(socket);

    if (audience.size === 0) this.audiences.delete(key);
  }

  private removeLocation(socket: GatewaySocket): void {
    const key = this.locationKeys.get(socket);

    if (key === undefined) return;
    this.remove(key, socket);
    this.locationKeys.delete(socket);
  }
}
