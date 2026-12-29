import type { SessionData } from "@/hooks/auth/use-session";

export const createTestSession = (
  userId: string,
  discordId = `discord-${userId}`,
): SessionData => ({
  user: {
    id: userId,
    discordId,
    name: "Member",
    email: `${userId}@example.test`,
    emailVerified: true,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  },
  session: {
    id: `session-${userId}`,
    userId,
    token: "fixture-token",
    expiresAt: new Date("2099-01-01"),
    createdAt: new Date(0),
    updatedAt: new Date(0),
  },
});
