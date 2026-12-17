import { httpClientFromResponses } from "../../test/http-fixtures.js";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  mock,
  setSystemTime,
  test,
} from "bun:test";
import { generateKeyPairSync, sign } from "node:crypto";
import { TestClock } from "effect/testing";
import { Effect, Fiber } from "effect";
import { makeMargonemProofVerifier } from "./margonem-proof.js";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

const config = {
  margonemSigningKeyUrls: {
    pl: "https://margonem.example/signing-key.pem",
    en: "https://margonem-com.example/signing-key.pem",
  },
};

const proofOptions = () => {
  const accountId = "7";
  const characterId = "11";
  const socketId = "connection-1";

  const token = `lootlog:${socketId}:${accountId}:02${BigInt(characterId)
    .toString(16)
    .padStart(16, "0")}ffffffffffffffff${"a".repeat(32)}`;

  const ts = fixedNow.getTime();

  return {
    accountId,
    characterId,
    socketId,
    gameVersion: "pl" as const,
    proof: {
      userId: accountId,
      characterId,
      token,
      ts,
      validatedString: `${accountId}+${token}+${ts}+0+`,
      signatureBase64: "invalid-signature",
    },
  };
};

const response = (body: Uint8Array) => new Response(new Uint8Array(body));

const invalidKeyResponse = () =>
  response(new TextEncoder().encode("-----BEGIN PUBLIC KEY-----\ninvalid\n"));

describe("Margonem proof verifier", () => {
  test("rejects malformed proof without an outbound request", async () => {
    const get = mock(() => Effect.die("HTTP must not run"));

    const verifier = makeMargonemProofVerifier(
      config,
      httpClientFromResponses(get),
    );

    await expect(
      Effect.runPromise(
        verifier.verify({ ...proofOptions(), proof: { malformed: true } }),
      ),
    ).resolves.toEqual({ valid: false, reason: "missing or malformed proof" });
    expect(get).not.toHaveBeenCalled();
  });

  test.each([
    ["1+", "guest session proof"],
    ["0+sub", "sub-account session proof"],
    ["", "validated string mismatch"],
    ["0", "validated string mismatch"],
  ])(
    "rejects proof whose session flags are %p without an outbound request",
    async (sessionFlags, reason) => {
      const get = mock(() => Effect.die("HTTP must not run"));

      const verifier = makeMargonemProofVerifier(
        config,
        httpClientFromResponses(get),
      );

      const options = proofOptions();
      const { userId, token, ts } = options.proof;

      const signedFields = `${userId}+${token}+${ts}`;

      await expect(
        Effect.runPromise(
          verifier.verify({
            ...options,
            proof: {
              ...options.proof,
              validatedString:
                sessionFlags === ""
                  ? signedFields
                  : `${signedFields}+${sessionFlags}`,
            },
          }),
        ),
      ).resolves.toEqual({ valid: false, reason });
      expect(get).not.toHaveBeenCalled();
    },
  );

  test("rejects oversized key responses and bounds the refresh attempts", async () => {
    const get = mock(() =>
      Effect.succeed(response(new Uint8Array(64 * 1_024 + 1))),
    );

    const verifier = makeMargonemProofVerifier(
      config,
      httpClientFromResponses(get),
    );

    await expect(
      Effect.runPromise(verifier.verify(proofOptions())),
    ).resolves.toEqual({ valid: false, reason: "invalid proof signature" });
    expect(get).toHaveBeenCalledTimes(2);
  });

  test("shares a cold fetch and preserves it when one joining socket disconnects", async () => {
    const responseReady = Promise.withResolvers<Response>();
    const fetching = Promise.withResolvers<void>();

    const get = mock(() =>
      Effect.promise(() => {
        fetching.resolve();

        return responseReady.promise;
      }),
    );

    const verifier = makeMargonemProofVerifier(
      config,
      httpClientFromResponses(get),
    );

    const first = Effect.runFork(verifier.verify(proofOptions()));

    await fetching.promise;
    const other = Effect.runPromise(verifier.verify(proofOptions()));
    await Effect.runPromise(Fiber.interrupt(first));
    responseReady.resolve(invalidKeyResponse());
    expect(await other).toEqual({
      valid: false,
      reason: "invalid proof signature",
    });
    expect(get).toHaveBeenCalledTimes(2);
  });

  test("an invalid-signature join storm performs only one forced refresh per minute", async () => {
    const get = mock(() => Effect.succeed(invalidKeyResponse()));

    const verifier = makeMargonemProofVerifier(
      config,
      httpClientFromResponses(get),
    );

    const results = await Promise.all(
      Array.from({ length: 100 }, () =>
        Effect.runPromise(verifier.verify(proofOptions())),
      ),
    );

    expect(results).toEqual(
      results.map(() => ({ valid: false, reason: "invalid proof signature" })),
    );
    expect(get).toHaveBeenCalledTimes(2);
    await Effect.runPromise(verifier.verify(proofOptions()));
    expect(get).toHaveBeenCalledTimes(2);
  });
  test("rejects expired cached signing keys throughout a refresh outage", async () => {
    const pair = generateKeyPairSync("rsa", { modulusLength: 2048 });

    const pem = pair.publicKey
      .export({ type: "spki", format: "pem" })
      .toString();

    let unavailable = false;

    const get = mock(() =>
      Effect.succeed(
        unavailable ? new Response(null, { status: 503 }) : new Response(pem),
      ),
    );

    const verifier = makeMargonemProofVerifier(
      config,
      httpClientFromResponses(get),
    );

    const options = proofOptions();

    const signedAt = (ts: number) => {
      const validatedString = `${options.accountId}+${options.proof.token}+${ts}+0+`;

      return {
        ...options,
        proof: {
          ...options.proof,
          ts,
          validatedString,
          signatureBase64: sign(
            "sha256",
            Buffer.from(validatedString),
            pair.privateKey,
          ).toString("base64"),
        },
      };
    };

    await Effect.runPromise(
      Effect.gen(function* () {
        yield* TestClock.setTime(options.proof.ts);
        expect((yield* verifier.verify(signedAt(options.proof.ts))).valid).toBe(
          true,
        );
        unavailable = true;
        const expiredAt = options.proof.ts + 12 * 60 * 60 * 1_000;
        yield* TestClock.setTime(expiredAt);

        for (let attempt = 0; attempt < 8; attempt++) {
          expect(
            (yield* verifier.verify(signedAt(expiredAt + attempt * 20_000)))
              .valid,
          ).toBe(false);
          yield* TestClock.adjust(20_000);
        }
      }).pipe(Effect.provide(TestClock.layer())),
    );
  });

  test("verifies each game version against its own signing key", async () => {
    const plPair = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const enPair = generateKeyPairSync("rsa", { modulusLength: 2048 });

    const get = mock((url: string) =>
      Effect.succeed(
        new Response(
          (url === config.margonemSigningKeyUrls.en ? enPair : plPair).publicKey
            .export({ type: "spki", format: "pem" })
            .toString(),
        ),
      ),
    );

    const verifier = makeMargonemProofVerifier(
      config,
      httpClientFromResponses(get),
    );

    const options = proofOptions();

    const signedBy = (key: typeof enPair.privateKey) => ({
      ...options,
      proof: {
        ...options.proof,
        signatureBase64: sign(
          "sha256",
          Buffer.from(options.proof.validatedString),
          key,
        ).toString("base64"),
      },
    });

    await expect(
      Effect.runPromise(
        verifier.verify({ ...signedBy(enPair.privateKey), gameVersion: "en" }),
      ),
    ).resolves.toEqual({ valid: true });
    await expect(
      Effect.runPromise(verifier.verify(signedBy(enPair.privateKey))),
    ).resolves.toEqual({ valid: false, reason: "invalid proof signature" });
  });

  test("accepts signing-key rotation after the forced refresh window, including a failed refresh", async () => {
    const oldPair = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const newPair = generateKeyPairSync("rsa", { modulusLength: 2048 });

    let currentPem = oldPair.publicKey
      .export({ type: "spki", format: "pem" })
      .toString();

    let unavailable = false;

    const get = mock(() =>
      unavailable
        ? Effect.succeed(new Response(null, { status: 503 }))
        : Effect.succeed(new Response(currentPem)),
    );

    const verifier = makeMargonemProofVerifier(
      config,
      httpClientFromResponses(get),
    );

    const options = proofOptions();

    const signed = (key: typeof oldPair.privateKey) => ({
      ...options,
      proof: {
        ...options.proof,
        signatureBase64: sign(
          "sha256",
          Buffer.from(options.proof.validatedString),
          key,
        ).toString("base64"),
      },
    });

    await Effect.runPromise(
      Effect.gen(function* () {
        yield* TestClock.setTime(options.proof.ts);
        expect(yield* verifier.verify(signed(oldPair.privateKey))).toEqual({
          valid: true,
        });
        unavailable = true;
        expect((yield* verifier.verify(signed(newPair.privateKey))).valid).toBe(
          false,
        );
        expect(get).toHaveBeenCalledTimes(2);
        currentPem = newPair.publicKey
          .export({ type: "spki", format: "pem" })
          .toString();
        unavailable = false;
        expect((yield* verifier.verify(signed(newPair.privateKey))).valid).toBe(
          false,
        );
        expect(get).toHaveBeenCalledTimes(2);
        yield* TestClock.adjust(60_000);
        expect(yield* verifier.verify(signed(newPair.privateKey))).toEqual({
          valid: true,
        });
        expect(get).toHaveBeenCalledTimes(3);
      }).pipe(Effect.provide(TestClock.layer())),
    );
  });
});
