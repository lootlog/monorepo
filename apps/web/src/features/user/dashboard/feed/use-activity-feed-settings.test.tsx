// @vitest-environment happy-dom
import { configureApiClients } from "@lootlog/client/transport";
import {
  getGetPreferencesQueryKey,
  getGetUserPreferencesQueryKey,
  type SettingsDocumentsResponseDto,
} from "@lootlog/client/main";
import {
  DEFAULT_ACTIVITY_FEED_SETTINGS,
  type ActivityFeedSettings,
} from "@lootlog/domain/activity-feed";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, expect, it, onTestFinished } from "vitest";
import "@/i18n/config";
import { createUserPreferences } from "@/lib/testing/preferences";
import { useActivityFeedSettings } from "./use-activity-feed-settings";

afterEach(cleanup);

const documents = (
  settings: ActivityFeedSettings,
): SettingsDocumentsResponseDto => ({
  domains: {
    general: {
      effective: { activityFeed: settings },
      layers: [],
      sources: {},
      schemaVersion: 1,
    },
  },
});

async function queueFilterAndPause() {
  const responses: Array<(response: Response) => void> = [];

  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: () =>
          new Promise<Response>((resolve) => {
            responses.push(resolve);
          }),
      },
    }),
  );

  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });

  onTestFinished(() => queryClient.clear());

  queryClient.setQueryData(
    getGetUserPreferencesQueryKey(),
    createUserPreferences(),
  );
  queryClient.setQueryData(
    getGetPreferencesQueryKey({
      domains: "general",
    }),
    documents(DEFAULT_ACTIVITY_FEED_SETTINGS),
  );

  const { result } = renderHook(() => useActivityFeedSettings(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });

  act(() => result.current.update({ withLootOnly: true }));
  act(() => result.current.update({ paused: true }));
  await waitFor(() => expect(result.current.settings.paused).toBe(true));
  await waitFor(() => expect(responses).toHaveLength(1));

  return { result, responses };
}

it("keeps a queued change visible when an earlier save responds first", async () => {
  const { result, responses } = await queueFilterAndPause();

  await act(async () => {
    responses[0]?.(
      Response.json(
        documents({ ...DEFAULT_ACTIVITY_FEED_SETTINGS, withLootOnly: true }),
      ),
    );
  });
  expect(result.current.settings).toMatchObject({
    withLootOnly: true,
    paused: true,
  });

  await waitFor(() => expect(responses).toHaveLength(2));
  await act(async () => {
    responses[1]?.(
      Response.json(
        documents({
          ...DEFAULT_ACTIVITY_FEED_SETTINGS,
          withLootOnly: true,
          paused: true,
        }),
      ),
    );
  });
  expect(result.current.settings).toMatchObject({
    withLootOnly: true,
    paused: true,
  });
});

it("restores the saved filters and pause state after both queued changes fail", async () => {
  const { result, responses } = await queueFilterAndPause();

  await act(async () => {
    responses[0]?.(new Response(null, { status: 503 }));
  });

  await waitFor(() => expect(responses).toHaveLength(2));
  expect(result.current.settings.paused).toBe(true);
  await act(async () => {
    responses[1]?.(new Response(null, { status: 503 }));
  });

  await waitFor(() => expect(result.current.settings.paused).toBe(false));
  expect(result.current.settings.withLootOnly).toBe(false);
});
