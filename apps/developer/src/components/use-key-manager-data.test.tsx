import { expect, test } from "bun:test";
import { QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import {
  apiKeysQueryOptions,
  createKeyQueryClient,
  keyLimitsQueryOptions,
} from "@/lib/key-queries";
import type { ApiKey } from "@/lib/key-client";
import { useKeyManagerData } from "./use-key-manager-data";

function KeyAvailability() {
  const { keyLimitReached } = useKeyManagerData("owner");

  return keyLimitReached ? "blocked" : "available";
}

test("only keys active at the time of the response consume the creation limit", () => {
  const client = createKeyQueryClient();
  const observed = "2026-09-08T12:00:00.000Z";

  const keys: ApiKey[] = [
    ...Array<string>(10).fill(observed),
    null,
    "2026-09-09T12:00:00.000Z",
  ].map((expiresAt, i) => ({
    expiresAt,
    id: String(i),
    name: "integration",
    organizationIds: [],
    personalData: true,
    mode: "read",
    start: null,
    createdAt: "2026-09-01T12:00:00.000Z",
  }));

  client.setQueryData(apiKeysQueryOptions("owner").queryKey, keys, {
    updatedAt: Date.parse(observed),
  });

  const availability = (apiKeys: number) => {
    client.setQueryData([...keyLimitsQueryOptions("owner").queryKey], {
      apiKeys,
    });

    return renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <KeyAvailability />
      </QueryClientProvider>,
    );
  };

  expect(availability(2)).toBe("blocked");
  expect(availability(3)).toBe("available");
  client.clear();
});
