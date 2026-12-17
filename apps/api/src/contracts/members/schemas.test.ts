import { expect, test } from "bun:test";
import * as Schema from "effect/Schema";
import { NullableMemberResponse } from "./schemas.js";

test("member responses reject impossible dates and unknown role capabilities", () => {
  const member = {
    id: 1,
    userId: "user",
    guildId: "organization",
    type: "USER",
    name: "Player",
    active: true,
    roles: [],
    updatedAt: "2026-09-04T12:00:00Z",
  } as const;

  const decode = Schema.decodeUnknownSync(NullableMemberResponse);
  expect(decode(member)).toEqual(member);
  expect(() =>
    decode({ ...member, updatedAt: "2026-02-29T12:00:00Z" }),
  ).toThrow();
  expect(() =>
    decode({
      ...member,
      roles: [
        {
          id: "r",
          guildId: "organization",
          name: "Role",
          color: null,
          permissions: ["UNKNOWN"],
        },
      ],
    }),
  ).toThrow();
});
