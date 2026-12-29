import { ForwardAuthIdentity } from "#src/runtime/auth/forward-auth-identity";
import { describe, expect, it } from "bun:test";
import { Effect, Layer } from "effect";
import { SettingsData } from "#src/settings-documents/settings-data";
import {
  getPreferences,
  SettingsAccessDenied,
  SettingsIdentity,
} from "./preferences.operations.js";

const makeData = (overrides: Partial<SettingsData["Service"]> = {}) =>
  SettingsData.of({
    getGuildPreferences: () => Effect.succeed({ guilds: {} }),
    getPreferences: () => Effect.succeed({ domains: {} }),
    patchPreferences: () => Effect.succeed({ domains: {} }),
    ...overrides,
  });

const provideServices = (
  data: SettingsData["Service"],
  identity: SettingsIdentity["Service"] = SettingsIdentity.of({
    userId: Effect.succeed("user-a"),
  }),
) =>
  Layer.mergeAll(
    Layer.succeed(ForwardAuthIdentity, {
      userId: "user",
      discordId: "discord",
    }),
    Layer.succeed(SettingsData, data),
    Layer.succeed(SettingsIdentity, identity),
  );

describe("settings HttpApi handlers", () => {
  it("fails closed before reading settings without an authenticated user", async () => {
    const denied = new SettingsAccessDenied({
      status: 401,
      code: "AUTH_REQUIRED",
    });

    let dataCalled = false;

    const layer = provideServices(
      makeData({
        getPreferences: () => {
          dataCalled = true;

          return Effect.succeed({ domains: {} });
        },
      }),
      SettingsIdentity.of({ userId: Effect.fail(denied) }),
    );

    const error = await Effect.runPromise(
      Effect.flip(
        getPreferences({ domains: "appearance" }).pipe(Effect.provide(layer)),
      ),
    );

    expect(error).toBe(denied);
    expect(dataCalled).toBe(false);
  });
});
