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

it.each([
  { filterSaved: true, pauseSaved: true },
  { filterSaved: true, pauseSaved: false },
  { filterSaved: false, pauseSaved: false },
  { filterSaved: false, pauseSaved: true },
])(
  "keeps the queued pause visible, then reflects the saved feed settings (filter $filterSaved, pause $pauseSaved)",
  async ({ filterSaved, pauseSaved }) => {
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
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      ),
    });

    act(() => result.current.update({ withLootOnly: true }));
    act(() => result.current.update({ paused: true }));
    await waitFor(() => expect(result.current.settings.paused).toBe(true));
    await waitFor(() => expect(responses).toHaveLength(1));

    await act(async () => {
      responses[0]?.(
        filterSaved
          ? Response.json(
              documents({
                ...DEFAULT_ACTIVITY_FEED_SETTINGS,
                withLootOnly: true,
              }),
            )
          : new Response(null, { status: 503 }),
      );
    });
    await waitFor(() => expect(responses).toHaveLength(2));
    await waitFor(() =>
      expect(result.current.settings).toMatchObject({
        withLootOnly: filterSaved,
        paused: true,
      }),
    );

    await act(async () => {
      responses[1]?.(
        pauseSaved
          ? Response.json(
              documents({
                ...DEFAULT_ACTIVITY_FEED_SETTINGS,
                withLootOnly: filterSaved,
                paused: true,
              }),
            )
          : new Response(null, { status: 503 }),
      );
    });
    await waitFor(() => expect(queryClient.isMutating()).toBe(0));
    await waitFor(() =>
      expect(result.current.settings).toMatchObject({
        withLootOnly: filterSaved,
        paused: pauseSaved,
      }),
    );
    expect(responses).toHaveLength(2);
  },
);
