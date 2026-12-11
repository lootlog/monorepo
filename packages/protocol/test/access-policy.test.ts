import { describe, expect, test } from "bun:test";
import { Capability } from "@lootlog/schema/permissions";
import { Schema } from "effect";
import {
  AccessPolicySnapshot,
  canReadPolicyNpc,
  createAccessPolicySnapshot,
  diffAccessPolicies,
  isAccessPolicySnapshot,
} from "../src/realtime/access-policy.js";

const role = (permissions: Capability[], from = 0, to = 500) => ({
  permissions,
  lvlRangeFrom: from,
  lvlRangeTo: to,
});

const guild = (roles: ReturnType<typeof role>[], id = "one") => ({
  guild: { id, ownerId: "owner" },
  roles,
});

const snapshot = (guilds: ReturnType<typeof guild>[], viewer = "member") =>
  createAccessPolicySnapshot(guilds, viewer);

describe("realtime effective access policy", () => {
  test("a client keeps the capabilities it knows when the gateway names one it does not", () => {
    const decoded = Schema.decodeUnknownSync(AccessPolicySnapshot)({
      version: "v",
      organizations: [
        {
          organizationId: "one",
          owner: false,
          permissions: [Capability.LOOTLOG_TIMERS_READ, "LOOTLOG_FUTURE"],
          grants: [
            {
              permission: Capability.LOOTLOG_TIMERS_READ,
              ranges: [{ from: 0, to: 500 }],
            },
            { permission: "LOOTLOG_FUTURE", ranges: [{ from: 0, to: 500 }] },
          ],
        },
      ],
    });

    expect(decoded.organizations[0]).toEqual({
      organizationId: "one",
      owner: false,
      permissions: [Capability.LOOTLOG_TIMERS_READ],
      grants: [
        {
          permission: Capability.LOOTLOG_TIMERS_READ,
          ranges: [{ from: 0, to: 500 }],
        },
      ],
    });
  });

  test("duplicate and overlapping grants, role and organization ordering do not change access", () => {
    const a = guild([role([Capability.LOOTLOG_TIMERS_READ], 0, 500)]);
    const b = guild([role([Capability.LOOTLOG_CHAT_READ])], "two");
    const previous = snapshot([a, b]);

    const next = snapshot([
      b,
      guild([
        role([Capability.LOOTLOG_TIMERS_READ], 200, 500),
        role([Capability.LOOTLOG_TIMERS_READ], 0, 300),
        role([Capability.LOOTLOG_TIMERS_READ], 0, 300),
      ]),
    ]);

    expect(next.version).toBe(previous.version);
    expect(diffAccessPolicies(previous, next)).toEqual([]);
    expect(isAccessPolicySnapshot(next)).toBe(true);
  });

  test("integer-adjacent grants preserve fractional NPC access gaps", () => {
    const previous = snapshot([
      guild([role([Capability.LOOTLOG_TIMERS_READ], 0, 200)]),
    ]);

    const next = snapshot([
      guild([
        role([Capability.LOOTLOG_TIMERS_READ], 0, 100),
        role([Capability.LOOTLOG_TIMERS_READ], 101, 200),
      ]),
    ]);

    const previousOrganization = previous.organizations[0];
    const nextOrganization = next.organizations[0];

    if (!previousOrganization || !nextOrganization)
      throw new Error("Missing fixture policy");
    expect(
      canReadPolicyNpc(previousOrganization, "timers", {
        type: "ELITE2",
        lvl: 100.5,
      }),
    ).toBe(true);
    expect(
      canReadPolicyNpc(nextOrganization, "timers", {
        type: "ELITE2",
        lvl: 100.5,
      }),
    ).toBe(false);

    for (const lvl of [0, 100, 101, 200]) {
      expect(
        canReadPolicyNpc(nextOrganization, "timers", { type: "ELITE2", lvl }),
      ).toBe(true);
    }

    expect(diffAccessPolicies(previous, next)).toEqual([
      {
        organizationId: "one",
        areas: ["timers"],
        restricted: true,
        expanded: false,
      },
    ]);
  });

  test("tier revocation and narrower levels affect only timers of their organization", () => {
    const unaffected = guild([role([Capability.LOOTLOG_CHAT_READ])], "two");

    const previous = snapshot([
      guild([
        role([
          Capability.LOOTLOG_TIMERS_READ,
          Capability.LOOTLOG_TIMERS_TITANS_READ,
          Capability.LOOTLOG_CHAT_READ,
        ]),
      ]),
      unaffected,
    ]);

    const next = snapshot([
      guild([
        role([Capability.LOOTLOG_TIMERS_READ], 200, 500),
        role([Capability.LOOTLOG_CHAT_READ]),
      ]),
      unaffected,
    ]);

    expect(diffAccessPolicies(previous, next)).toEqual([
      {
        organizationId: "one",
        areas: ["timers"],
        restricted: true,
        expanded: false,
      },
    ]);
    const policy = next.organizations[0];

    if (!policy) throw new Error("Missing fixture policy");
    expect(
      canReadPolicyNpc(policy, "timers", { type: "TITAN", lvl: 250 }),
    ).toBe(false);
    expect(
      canReadPolicyNpc(policy, "timers", { type: "ELITE2", lvl: 100 }),
    ).toBe(false);
    expect(
      canReadPolicyNpc(policy, "timers", { type: "ELITE2", lvl: 250 }),
    ).toBe(true);
    expect(canReadPolicyNpc(policy, "chat", null)).toBe(true);
  });

  test("hero trackers need the heroes tier, as on the server", () => {
    const policy = snapshot([
      guild([
        role([Capability.LOOTLOG_NOTIFICATIONS_READ], 0, 100),
        role([Capability.LOOTLOG_NOTIFICATIONS_HEROES_READ], 0, 300),
      ]),
    ]).organizations[0];

    if (!policy) throw new Error("Missing fixture policy");
    expect(
      canReadPolicyNpc(policy, "notifications", {
        type: "HERO_TRACKER",
        lvl: 282,
      }),
    ).toBe(true);
    expect(
      canReadPolicyNpc(policy, "notifications", { type: "ELITE2", lvl: 282 }),
    ).toBe(false);
  });

  test("expansion never marks a restriction and range shifts report both directions", () => {
    const previous = snapshot([
      guild([role([Capability.LOOTLOG_TIMERS_READ], 100, 200)]),
    ]);

    const expanded = snapshot([
      guild([role([Capability.LOOTLOG_TIMERS_READ], 0, 500)]),
    ]);

    const shifted = snapshot([
      guild([role([Capability.LOOTLOG_TIMERS_READ], 150, 250)]),
    ]);

    expect(diffAccessPolicies(previous, expanded)).toEqual([
      {
        organizationId: "one",
        areas: ["timers"],
        restricted: false,
        expanded: true,
      },
    ]);
    expect(diffAccessPolicies(previous, shifted)).toEqual([
      {
        organizationId: "one",
        areas: ["timers"],
        restricted: true,
        expanded: true,
      },
    ]);
  });

  test("removed organizations affect every area without changing remaining organizations", () => {
    const one = guild([role([Capability.LOOTLOG_TIMERS_READ])]);
    const two = guild([role([Capability.LOOTLOG_CHAT_READ])], "two");
    const changes = diffAccessPolicies(snapshot([one, two]), snapshot([two]));
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({
      organizationId: "one",
      restricted: true,
      expanded: false,
    });
    expect(changes[0]?.areas).toContain("chat");
    expect(changes[0]?.areas).toContain("timers");
  });

  test("administrator NPC reads ignore redundant grants while loot ranges remain significant", () => {
    const previous = snapshot([guild([role([Capability.ADMIN])])]);

    const next = snapshot([
      guild([
        role([Capability.ADMIN]),
        role([Capability.LOOTLOG_TIMERS_TITANS_READ], 100, 200),
      ]),
    ]);

    expect(next.version).toBe(previous.version);

    const withLoot = snapshot([
      guild([
        role([Capability.ADMIN]),
        role(
          [Capability.LOOTLOG_LOOTS_READ, Capability.LOOTLOG_LOOTS_TITANS_READ],
          100,
          200,
        ),
      ]),
    ]);

    expect(diffAccessPolicies(previous, withLoot)).toEqual([
      {
        organizationId: "one",
        areas: ["loots"],
        restricted: false,
        expanded: true,
      },
    ]);
    const policy = next.organizations[0];

    if (!policy) throw new Error("Missing fixture policy");
    expect(
      canReadPolicyNpc(policy, "timers", { type: "TITAN", lvl: 700 }),
    ).toBe(true);
    expect(
      canReadPolicyNpc(policy, "timers", { type: "INVALID", lvl: 700 }),
    ).toBe(false);
  });

  test("NPC tiers require base feature access and role-granted level coverage", () => {
    const previous = snapshot([
      guild([role([Capability.LOOTLOG_CHAT_TITANS_READ])]),
    ]);

    const policy = previous.organizations[0];

    if (!policy) throw new Error("Missing fixture policy");
    expect(canReadPolicyNpc(policy, "chat", { type: "TITAN", lvl: 250 })).toBe(
      false,
    );
    expect(canReadPolicyNpc(policy, "chat", null)).toBe(false);
  });
});

test("loot tier coverage keeps the base grant on the same role", () => {
  const split = snapshot([
    guild([
      role([Capability.LOOTLOG_LOOTS_READ]),
      role([Capability.LOOTLOG_LOOTS_TITANS_READ]),
    ]),
  ]);

  const combined = snapshot([
    guild([
      role([
        Capability.LOOTLOG_LOOTS_READ,
        Capability.LOOTLOG_LOOTS_TITANS_READ,
      ]),
    ]),
  ]);

  expect(diffAccessPolicies(split, combined)).toEqual([
    {
      organizationId: "one",
      areas: ["loots"],
      restricted: false,
      expanded: true,
    },
  ]);
});
