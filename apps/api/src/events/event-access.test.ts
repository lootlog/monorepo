import { describe, expect, it } from "bun:test";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";

import type { roleTable } from "#src/database/drizzle/organization.schema";
import { makeEventAccess } from "#src/events/event-access";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

type Role = typeof roleTable.$inferSelect;

const role = (from: number, to: number): Role => ({
  id: "role-1",
  name: "Role",
  color: 0,
  position: 0,
  permissions: [Capability.LOOTLOG_EVENTS_READ],
  lvlRangeFrom: from,
  lvlRangeTo: to,
  guildId: "guild-1",
  createdAt: fixedNow,
  updatedAt: fixedNow,
});

describe("event access Effect module", () => {
  it("keeps hero visibility fail-closed to one matching role range", () => {
    const access = makeEventAccess({
      select: () => {
        throw new Error("Unexpected database access");
      },
    });

    const policy = createAccessPolicy({
      capabilities: [Capability.LOOTLOG_EVENTS_READ],
    });

    expect(access.isHeroVisible({ npcLvl: 100 }, [role(90, 110)], policy)).toBe(
      true,
    );
    expect(access.isHeroVisible({ npcLvl: 120 }, [role(90, 110)], policy)).toBe(
      false,
    );
  });
});
