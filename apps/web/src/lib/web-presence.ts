import type { PresenceDelta } from "@/lib/gateway-client";

export type MemberWebPresenceSession = {
  sessionId: string;
};

export type MemberWebPresenceByDiscordId = Map<string, Set<string>>;

export const mapMemberWebPresenceByDiscordId = (
  sessions: Record<string, MemberWebPresenceSession[]> | undefined,
): MemberWebPresenceByDiscordId => {
  const presenceByDiscordId: MemberWebPresenceByDiscordId = new Map();

  for (const [discordId, memberSessions] of Object.entries(sessions ?? {})) {
    const sessionIds = new Set<string>();

    for (const { sessionId } of memberSessions) {
      if (sessionId.length > 0) sessionIds.add(sessionId);
    }

    if (sessionIds.size > 0) {
      presenceByDiscordId.set(discordId, sessionIds);
    }
  }

  return presenceByDiscordId;
};

export const applyMemberWebPresenceUpdates = (
  previous: MemberWebPresenceByDiscordId,
  changes: PresenceDelta["changes"],
): MemberWebPresenceByDiscordId => {
  let next = previous;

  for (const change of changes) {
    if (change.action === "upsert" && change.presence.platform !== "web-app")
      continue;
    const session = change.action === "upsert" ? change.presence : change;
    const discordId = session.discordId ?? session.userId;
    const sessions = next.get(discordId);

    const online =
      change.action === "upsert" && change.presence.status === "online";

    if ((sessions?.has(session.sessionId) ?? false) === online) continue;
    const updated = new Set(sessions);

    if (online) updated.add(session.sessionId);
    else updated.delete(session.sessionId);

    if (next === previous) next = new Map(previous);

    if (updated.size) next.set(discordId, updated);
    else next.delete(discordId);
  }

  return next;
};

export const isMemberOnlineOnWeb = (
  presenceByDiscordId: MemberWebPresenceByDiscordId | undefined,
  discordId: string,
) => (presenceByDiscordId?.get(discordId)?.size ?? 0) > 0;
