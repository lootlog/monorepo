import { ApiError } from "@lootlog/client/transport";
import { describe, expect, it } from "vitest";
import { rethrowBattleRouteError } from "./battle-route-error";

const battleApiError = (status: number) =>
  new ApiError({
    message: `HTTP ${status}`,
    method: "GET",
    status,
    url: "https://battlelog.test/battles/public/not-a-battle-id",
  });

describe("rethrowBattleRouteError", () => {
  it.each([400, 404])(
    "opens the not found page when the API answers %s for a battle link",
    (status) => {
      expect(() => rethrowBattleRouteError(battleApiError(status))).toThrow(
        expect.objectContaining({ isNotFound: true }),
      );
    },
  );

  it("keeps a service failure an error the player can retry", () => {
    const error = battleApiError(503);

    expect(() => rethrowBattleRouteError(error)).toThrow(error);
  });
});
