import { expect, test } from "bun:test";
import {
  HERO_SIGHTING_CAPABILITIES_FEATURE,
  LOOT_DRAW_CAPABILITY_FEATURE,
} from "@lootlog/protocol/realtime";
import { Capability } from "@lootlog/schema/permissions";
import { membership } from "../../test/realtime-fixtures.js";
import { sessionAccessPolicy } from "./session-access.js";

const GATED: readonly Capability[] = [
  Capability.LOOTLOG_HERO_SIGHTINGS_READ,
  Capability.LOOTLOG_HERO_SIGHTINGS_WRITE,
  Capability.LOOTLOG_LOOTS_DRAW,
];

test.each([
  [undefined, []],
  [
    [HERO_SIGHTING_CAPABILITIES_FEATURE],
    [
      Capability.LOOTLOG_HERO_SIGHTINGS_READ,
      Capability.LOOTLOG_HERO_SIGHTINGS_WRITE,
    ],
  ],
  [[LOOT_DRAW_CAPABILITY_FEATURE], [Capability.LOOTLOG_LOOTS_DRAW]],
])(
  "a session declaring features %p receives gated capabilities %p",
  (features, expected) => {
    const [organization] = sessionAccessPolicy({
      discordId: "member",
      features,
      guilds: [
        membership("organization-1", [
          Capability.LOOTLOG_TIMERS_READ,
          ...GATED,
        ]),
      ],
    }).organizations;

    expect(
      organization?.permissions.filter((permission) =>
        GATED.includes(permission),
      ),
    ).toEqual(expected);
    expect(organization?.permissions).toContain(Capability.LOOTLOG_TIMERS_READ);
  },
);
