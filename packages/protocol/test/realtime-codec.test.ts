import { describe, expect, test } from "bun:test";
import { Result } from "effect";
import {
  decodeCommandSuccess,
  decodeRealtimeFrame,
  encodeRealtimeFrame,
  prepareRealtimeFrame,
  tryEncodeRealtimeFrame,
  RealtimeCodecError,
  tryDecodeRealtimeFrame,
  tryParseEncodedRealtimeFrame,
} from "../src/realtime/codec.ts";
import {
  PRESENCE_EXPIRY_MS,
  PRESENCE_HEARTBEAT_INTERVAL_MS,
  type ClientCommand,
  type RealtimeFrame,
} from "../src/realtime/protocol.ts";

describe("realtime JSON codec", () => {
  test.each([false, true])(
    "preserves presence locations when included: %s",
    (includeLocation) => {
      const basePresence = {
        userId: "user-1",
        sessionId: "session-1",
        organizationIds: ["organization-1"],
        platform: "game" as const,
        status: "online" as const,
        confidence: "verified" as const,
        isAfk: false,
        lastSeen: 1_000,
      };

      const presence = includeLocation
        ? {
            ...basePresence,
            location: { map: "Kwieciste Przejście", mapId: 42, x: 4, y: 7 },
          }
        : basePresence;

      const frames = [
        {
          v: 1,
          type: "presence.snapshot",
          data: {
            organizationId: "organization-1",
            revision: 1,
            presences: [presence],
          },
        },
        {
          v: 1,
          type: "presence.delta",
          data: {
            organizationId: "organization-1",
            revision: 1,
            changes: [{ action: "upsert", presence }],
          },
        },
      ] satisfies RealtimeFrame[];

      for (const frame of frames) {
        expect(decodeRealtimeFrame(JSON.stringify(frame))).toEqual(frame);
        expect(decodeRealtimeFrame(encodeRealtimeFrame(frame))).toEqual(frame);
      }
    },
  );

  test("prepares canonical frames without exposing unknown envelope or nested fields", () => {
    const canonical = {
      v: 1,
      type: "presence.snapshot",
      data: {
        organizationId: "organization-1",
        revision: 1,
        presences: [
          {
            userId: "user-1",
            sessionId: "session-1",
            organizationIds: ["organization-1"],
            platform: "game",
            status: "online",
            confidence: "verified",
            isAfk: false,
            lastSeen: 1_000,
            character: {
              characterId: "123",
              accountId: "456",
              name: "Hero 🐉",
              world: "Aldous",
              lvl: 200,
              prof: "w",
              icon: "hero.gif",
            },
          },
        ],
      },
    } as const;

    const input = {
      ...canonical,
      secret: "strip",
      data: {
        ...canonical.data,
        secret: "strip",
        presences: canonical.data.presences.map((presence) => ({
          ...presence,
          secret: "strip",
          character: { ...presence.character, secret: "strip" },
        })),
      },
    };

    const prepared = prepareRealtimeFrame(input);

    expect(prepared.frame).toStrictEqual(canonical);
    expect(JSON.parse(prepared.text)).toStrictEqual(canonical);
    expect(prepared.text).toBe(encodeRealtimeFrame(input));
    expect(input.data.presences[0]?.character.secret).toBe("strip");
  });

  test("preparation retains encoding failures for malformed typed input", () => {
    const invalid = {
      v: 1,
      type: "chat.cleared",
      data: { organizationId: "", payload: {} },
    } as const;

    expect(() => prepareRealtimeFrame(invalid)).toThrow(RealtimeCodecError);
    const result = tryEncodeRealtimeFrame(invalid);
    expect(Result.isFailure(result)).toBe(true);

    if (Result.isFailure(result))
      expect(result.failure.operation).toBe("encode");
  });

  test.each([undefined, "response"] as const)(
    "round-trips presence fetch delivery %s",
    (delivery) => {
      let data: Extract<ClientCommand, { type: "presence.fetch" }>["data"] = {
        organizationId: "organization-1",
        world: "Aldous",
      };

      if (delivery) data = { ...data, delivery };

      const frame = {
        v: 1,
        type: "presence.fetch",
        requestId: "request-1",
        data,
      } satisfies RealtimeFrame;

      expect(decodeRealtimeFrame(encodeRealtimeFrame(frame))).toEqual(frame);
    },
  );

  test.each([undefined, "discord-1"])(
    "round-trips presence deltas with optional Discord identity %s",
    (discordId) => {
      const identity = discordId
        ? { userId: "user-1", discordId }
        : { userId: "user-1" };

      const frame = {
        v: 1,
        type: "presence.delta",
        sequence: 9,
        data: {
          organizationId: "organization-1",
          revision: 9,
          changes: [
            {
              action: "remove",
              ...identity,
              sessionId: "session-0",
            },
            {
              action: "upsert",
              presence: {
                ...identity,
                sessionId: "session-1",
                organizationIds: ["organization-1"],
                platform: "web-app",
                status: "online",
                confidence: "verified",
                isAfk: false,
                lastSeen: 1_000,
                character: undefined,
              },
            },
          ],
        },
      } satisfies RealtimeFrame;

      expect(decodeRealtimeFrame(encodeRealtimeFrame(frame))).toEqual(frame);
    },
  );

  test("round-trips the exact legacy map ping event shape", () => {
    const frame = {
      v: 1,
      type: "map-ping.received",
      data: {
        pingId: "ping-1",
        world: "classic",
        mapId: 7,
        type: "enemy",
        x: 10,
        y: 11,
        sender: { characterId: "123", name: "Hero" },
        createdAt: 1_000,
      },
    } satisfies RealtimeFrame;

    expect(decodeRealtimeFrame(encodeRealtimeFrame(frame))).toEqual(frame);
  });

  test("rejects malformed air tag observations at the protocol boundary", () => {
    const invalid = {
      v: 1,
      type: "air-tag.observation",
      requestId: "request-1",
      data: {
        expectedMapId: 7,
        observations: [
          { targetId: "target", nickname: "Enemy", relation: 99, x: 1, y: 2 },
        ],
      },
    };

    expect(() => decodeRealtimeFrame(JSON.stringify(invalid))).toThrow(
      RealtimeCodecError,
    );
  });

  test("rejects malformed and unknown frames", () => {
    expect(() => decodeRealtimeFrame("{")).toThrow(RealtimeCodecError);

    const unknownType = {
      v: 1,
      type: "rooms.join-raw",
      requestId: "request-1",
      data: { room: "private-room-name" },
    };

    expect(() => decodeRealtimeFrame(JSON.stringify(unknownType))).toThrow(
      RealtimeCodecError,
    );
  });

  test("rejects a __proto__ key that a receiver could assign as a prototype", () => {
    const frame = encodeRealtimeFrame({
      v: 1,
      type: "chat.cleared",
      data: {
        organizationId: "organization-1",
        payload: JSON.parse('{"__proto__":{"hidden":true}}'),
      },
    });

    const variants = [
      frame,
      frame.replace('"__proto__":', '"__proto__" :'),
      frame.replace('"__proto__":', '"\\u005f_proto__":'),
    ];

    for (const text of variants) {
      expect(() => decodeRealtimeFrame(text)).toThrow(RealtimeCodecError);
      expect(Result.isFailure(tryParseEncodedRealtimeFrame(text))).toBe(true);
    }
  });

  test("returns typed failures for untrusted frames", () => {
    const result = tryDecodeRealtimeFrame("{");
    expect(result._tag).toBe("Failure");

    if (Result.isFailure(result)) {
      expect(result.failure).toBeInstanceOf(RealtimeCodecError);
      expect(result.failure.operation).toBe("decode");
    }
  });

  test("keeps heartbeat safely below expiry", () => {
    expect(PRESENCE_HEARTBEAT_INTERVAL_MS).toBeLessThan(PRESENCE_EXPIRY_MS / 2);
  });
});

test("realtime policy snapshots round-trip through the v1 codec", () => {
  const accessPolicy = {
    version: "canonical-policy-version",
    organizations: [
      {
        organizationId: "organization-1",
        owner: false,
        permissions: ["LOOTLOG_TIMERS_READ"],
        grants: [
          {
            permission: "LOOTLOG_TIMERS_READ",
            ranges: [{ from: 200, to: 500 }],
          },
        ],
      },
    ],
  } as const;

  const data = {
    organizationIds: ["organization-1"],
    subscriptionScopes: [
      { topic: "organization.timers", organizationId: "organization-1" },
    ],
    accessPolicy,
  } as const;

  const frames = [
    {
      v: 1,
      type: "session.joined",
      data: { ...data, connectionId: "connection-1" },
    },
    {
      v: 1,
      type: "permissions.updated",
      data: {
        ...data,
        changes: [
          {
            organizationId: "organization-1",
            areas: ["timers"],
            restricted: true,
            expanded: false,
          },
        ],
      },
    },
  ] satisfies RealtimeFrame[];

  for (const frame of frames)
    expect(decodeRealtimeFrame(encodeRealtimeFrame(frame))).toEqual(frame);
});

test.each([
  {
    type: "loot-split.send",
    data: {
      splitId: "1200653658",
      choices: { "<script>": 1 },
      accepted: false,
      recipientCharacterIds: ["789"],
    },
  },
  {
    type: "map-ping.send",
    data: { expectedMapId: 7, type: "enemy", x: 10, y: 11, npcId: 0 },
  },
])("rejects a $type command whose ids break the contract", (command) => {
  expect(() =>
    decodeRealtimeFrame(
      JSON.stringify({ v: 1, requestId: "request-1", ...command }),
    ),
  ).toThrow(RealtimeCodecError);
});

describe("command success decoding", () => {
  test("decodes the gateway presence snapshot and rejects malformed ones", () => {
    const snapshot = {
      organizationId: "organization-1",
      revision: 4,
      presences: [],
    };

    expect(decodeCommandSuccess("presence.fetch", snapshot)).toEqual(snapshot);
    expect(() =>
      decodeCommandSuccess("presence.fetch", {
        ...snapshot,
        presences: [{}],
      }),
    ).toThrow("Invalid presence.fetch response");
    expect(() =>
      decodeCommandSuccess("presence.fetch", { presences: [] }),
    ).toThrow(RealtimeCodecError);
  });

  test("accepts extensible acknowledgements and rejects malformed success payloads", () => {
    expect(
      decodeCommandSuccess("map-ping.send", {
        status: "accepted",
        pingId: "ping",
        extension: { revision: 2 },
      }),
    ).toEqual({ status: "accepted", pingId: "ping" });
    expect(() =>
      decodeCommandSuccess("map-ping.send", { status: "accepted", pingId: 2 }),
    ).toThrow("Invalid map-ping.send response");
    expect(
      decodeCommandSuccess("air-tag.subscription", {
        status: "accepted",
        requestId: "request",
        scopes: [],
      }),
    ).toEqual({ status: "accepted", requestId: "request", scopes: [] });
    expect(() =>
      decodeCommandSuccess("air-tag.subscription", {
        status: "accepted",
        requestId: "request",
        scopes: [{ guildId: "organization" }],
      }),
    ).toThrow(RealtimeCodecError);
    expect(() =>
      decodeCommandSuccess("air-tag.observation", {
        status: "accepted",
        acceptedScopes: -1,
        acceptedTargets: 2,
      }),
    ).toThrow(RealtimeCodecError);
  });

  test("accepts a presence publication that reached no Lootlog", () => {
    expect(decodeCommandSuccess("presence.publish", undefined)).toBeUndefined();
  });
});
