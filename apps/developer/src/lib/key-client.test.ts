import { describe, expect, it } from "bun:test";
import { apiKeysCreateApiKey } from "@lootlog/client/auth";
import { ApiError, configureApiClients } from "@lootlog/client/transport";
import { getKeyErrorMessage, readKeyForm } from "./key-client";
import { portalText as t } from "./translations";

const failure = (
  status: number,
  data: { readonly code?: string; readonly message: string },
) =>
  new ApiError({
    data,
    message: "Request failed",
    method: "POST",
    status,
    url: "https://auth.test/auth/api-keys",
  });

describe("getKeyErrorMessage", () => {
  it("explains a 503 whose body names the reason only in its code", () => {
    expect(
      getKeyErrorMessage(
        failure(503, {
          code: "ORGANIZATION_SERVICE_UNAVAILABLE",
          message: "Service unavailable",
        }),
      ),
    ).toBe(t.organizationServiceUnavailable);
  });
});

it("sends a time-limited key for both selected organizations without personal data", async () => {
  const form = new FormData();
  form.set("name", "Dashboard");
  form.set("mode", "read-write");
  form.append("organizationIds", "101");
  form.append("organizationIds", "202");
  form.set("expiresIn", "30");

  const requests: unknown[] = [];

  const restore = configureApiClients({
    auth: {
      baseUrl: "https://auth.test",
      fetch: async (input, init) => {
        const request = new Request(input, init);
        requests.push({
          url: request.url,
          method: request.method,
          body: await request.json(),
        });

        return Response.json({
          id: "key-1",
          key: "test",
          name: "Dashboard",
          mode: "read-write",
          personalData: false,
          organizationIds: ["101", "202"],
          start: null,
          createdAt: "2026-09-01T00:00:00.000Z",
          expiresAt: "2026-10-01T00:00:00.000Z",
        });
      },
    },
  });

  try {
    await apiKeysCreateApiKey(readKeyForm(form));
    expect(requests).toEqual([
      {
        url: "https://auth.test/auth/api-keys",
        method: "POST",
        body: {
          name: "Dashboard",
          mode: "read-write",
          organizationIds: ["101", "202"],
          personalData: false,
          expiresIn: 2592000,
        },
      },
    ]);
  } finally {
    restore();
  }
});
