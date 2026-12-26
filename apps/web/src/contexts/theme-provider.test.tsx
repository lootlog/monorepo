// @vitest-environment happy-dom

import {
  getGetThemesQueryKey,
  getGetInteractiveThemeQueryKey,
  type InteractiveThemeResponseDto,
  getGetUserPreferencesQueryKey,
  type UserThemeResponseDto,
} from "@lootlog/client/main";
import { DEFAULT_SAKURA_SETTINGS } from "@lootlog/schema/interactive-theme";
import { configureApiClients } from "@lootlog/client/transport";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { toast } from "@lootlog/ui/lib/toast";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { Schema } from "effect";
import { sessionQueryOptions } from "@/hooks/auth/use-session-query";
import { useTheme } from "@/hooks/context/use-theme";
import { initializeTestTranslations } from "@/lib/testing/i18n";
import { createUserPreferences } from "@/lib/testing/preferences";
import { THEME_STORAGE_KEY } from "@lootlog/ui/themes/catalog";
import { ThemeProvider } from "./theme-provider";

await initializeTestTranslations();

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

const signedInSession = {
  data: {
    user: {
      id: "user-1",
      discordId: "discord-1",
      name: "Member",
      email: "member@example.test",
      emailVerified: true,
      createdAt: new Date(0),
      updatedAt: new Date(0),
    },
    session: {
      id: "session-1",
      userId: "user-1",
      token: "fixture-token",
      expiresAt: new Date("2099-01-01"),
      createdAt: new Date(0),
      updatedAt: new Date(0),
    },
  },
  error: null,
};

const setup = ({
  theme = "default",
  userThemes,
  gallery = false,
}: {
  gallery?: boolean;
  theme?: string;
  userThemes?: UserThemeResponseDto[];
} = {}) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  onTestFinished(() => client.clear());
  client.setQueryData(
    sessionQueryOptions.queryKey,
    userThemes ? signedInSession : { data: null, error: null },
  );
  client.setQueryData(
    getGetUserPreferencesQueryKey(),
    createUserPreferences({ theme }),
  );

  if (userThemes) {
    client.setQueryData(getGetThemesQueryKey(), userThemes);
  }

  return {
    client,
    ...renderHook(useTheme, {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>
          <ThemeProvider layout={gallery ? "gallery" : "public"}>
            {children}
          </ThemeProvider>
        </QueryClientProvider>
      ),
    }),
  };
};

const greenRias: UserThemeResponseDto = {
  id: "123e4567-e89b-12d3-a456-426614174000",
  name: "Zielona Rias",
  definition: {
    baseThemeId: "rias",
    accent: "#3FB950",
    overrides: {},
    wallpaper: "base",
    font: "inter",
    radius: "pill",
  },
  shareToken: null,
  createdAt: "2026-10-15T00:00:00.000Z",
  updatedAt: "2026-10-15T00:00:00.000Z",
};

const rootStyle = (property: string) =>
  document.documentElement.style.getPropertyValue(property);

it("persists the last selected theme when an earlier save is delayed", async () => {
  let finishFirst: (() => void) | undefined;

  const firstSave = new Promise<void>((resolve) => {
    finishFirst = resolve;
  });

  let saved = createUserPreferences();
  const writes: string[] = [];
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: async (input, init) => {
          const { theme } = Schema.decodeUnknownSync(
            Schema.Struct({ theme: Schema.String }),
          )(await new Request(input, init).json());

          writes.push(theme);

          if (theme === "cyberpunk") await firstSave;

          saved = { ...saved, theme };

          return Response.json(saved);
        },
      },
    }),
  );
  const { client, result } = setup();

  await act(async () => result.current.setTheme("cyberpunk"));
  await waitFor(() => expect(writes).toEqual(["cyberpunk"]));
  await act(async () => result.current.setTheme("pastel"));

  expect(result.current.theme).toBe("pastel");
  expect(writes).toEqual(["cyberpunk"]);

  await act(async () => finishFirst?.());
  await waitFor(() => expect(client.isMutating()).toBe(0));
  expect(saved.theme).toBe("pastel");
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("pastel");
});

it("reports a failed account save while keeping the selected preview", async () => {
  const showError = vi.spyOn(toast, "error").mockReturnValue("theme-error");
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: async () => Response.json({}, { status: 503 }),
      },
    }),
  );
  const { result } = setup();

  await act(async () => result.current.setTheme("pastel"));
  await waitFor(() =>
    expect(showError).toHaveBeenCalledWith("settings.appearance.saveError"),
  );
  expect(result.current.theme).toBe("pastel");
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("pastel");
});

it("applies the selected custom theme over its base theme", async () => {
  const { result } = setup({
    theme: `custom:${greenRias.id}`,
    userThemes: [greenRias],
  });

  expect(result.current.theme).toBe("rias");
  expect(result.current.customTheme?.id).toBe(greenRias.id);
  expect(document.documentElement.classList.contains("rias")).toBe(true);
  expect(rootStyle("--primary")).toBe("#3FB950");
  expect(rootStyle("--control-radius")).toBe("9999px");
});

it("falls back to the default theme once the selected custom theme is gone", async () => {
  const { result } = setup({
    theme: `custom:${greenRias.id}`,
    userThemes: [],
  });

  expect(result.current.theme).toBe("default");
  expect(result.current.customTheme).toBeNull();
  expect(rootStyle("--primary")).toBe("");
});

it("previews an unsaved definition and returns to the saved theme", async () => {
  const { result } = setup({ theme: "muted", userThemes: [] });

  await act(async () =>
    result.current.setPreview({
      ...greenRias.definition,
      baseThemeId: "cyberpunk",
      accent: "#FF4D4F",
    }),
  );
  expect(document.documentElement.classList.contains("cyberpunk")).toBe(true);
  expect(rootStyle("--primary")).toBe("#FF4D4F");

  await act(async () => result.current.setPreview(null));
  expect(document.documentElement.classList.contains("muted")).toBe(true);
  expect(rootStyle("--primary")).toBe("");
});

it("waits for account access, preserves the fallback across a save and restores it on revocation", async () => {
  let response: InteractiveThemeResponseDto = {
    userId: "user-1",
    interactiveTheme: { active: false, settings: null },
  };

  const settings = { ...DEFAULT_SAKURA_SETTINGS, petals: 15 };
  let saved: unknown;
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: async (input, init) => {
          const request = new Request(input, init);

          if (request.method === "PUT") {
            saved = await request.json();
            response = {
              userId: "user-1",
              interactiveTheme: { active: true, settings },
            };
          }

          return Response.json(response);
        },
      },
    }),
  );
  localStorage.setItem(THEME_STORAGE_KEY, "sakura");

  const { client, result } = setup({
    gallery: true,
    theme: "rias",
    userThemes: [],
  });

  expect(result.current.garden).toBeUndefined();
  await waitFor(() =>
    expect(result.current.interactiveTheme?.active).toBe(false),
  );
  await act(async () => result.current.interactiveTheme?.save(settings));
  await waitFor(() => expect(result.current.garden?.petals).toBe(15));
  expect(saved).toEqual({ userId: "user-1", active: true, settings });
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("rias");
  response = { userId: "user-1" };
  await act(async () =>
    client.refetchQueries({ queryKey: getGetInteractiveThemeQueryKey() }),
  );
  await waitFor(() => expect(result.current.interactiveTheme).toBeUndefined());
  expect(result.current.garden).toBeUndefined();
  expect(result.current.theme).toBe("rias");
});

it("hides the garden offline and waits for fresh permission on reconnect", async () => {
  const network = vi.spyOn(navigator, "onLine", "get");

  const setOnline = (online: boolean) =>
    act(async () => {
      network.mockReturnValue(online);
      window.dispatchEvent(new Event(online ? "online" : "offline"));
    });

  const granted = {
    userId: "user-1",
    interactiveTheme: { active: true, settings: null },
  };

  let confirm: (reply: Response) => void;

  const confirmation = new Promise<Response>((resolve) => {
    confirm = resolve;
  });

  let response = Promise.resolve(Response.json(granted));
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: () => response,
      },
    }),
  );
  const { result } = setup({ gallery: true, userThemes: [], theme: "rias" });
  await waitFor(() => expect(result.current.garden).toBeDefined());
  await setOnline(false);
  expect(result.current.interactiveTheme).toBeUndefined();
  expect(result.current.theme).toBe("rias");
  response = confirmation;
  await setOnline(true);
  expect(result.current.garden).toBeUndefined();
  expect(result.current.interactiveTheme).toBeUndefined();
  await act(async () => confirm(Response.json(granted)));
  await waitFor(() => expect(result.current.garden).toBeDefined());
});

it("never displays a previous account's garden after logout or a session change", async () => {
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: async () =>
          Response.json({
            userId: "user-1",
            interactiveTheme: { active: true, settings: null },
          }),
      },
    }),
  );
  const { client, result, rerender } = setup({ gallery: true, userThemes: [] });
  await waitFor(() =>
    expect(result.current.garden).toEqual(DEFAULT_SAKURA_SETTINGS),
  );
  await act(async () => {
    client.setQueryData(sessionQueryOptions.queryKey, {
      data: null,
      error: null,
    });
  });
  await waitFor(() => expect(result.current.garden).toBeUndefined());
  await act(async () => {
    client.setQueryData(sessionQueryOptions.queryKey, {
      data: {
        ...signedInSession.data,
        user: { ...signedInSession.data.user, id: "user-2" },
        session: {
          ...signedInSession.data.session,
          id: "session-2",
          userId: "user-2",
        },
      },
      error: null,
    });
  });
  await waitFor(() =>
    expect(
      client.getQueryCache().find({
        queryKey: getGetInteractiveThemeQueryKey(),
        type: "active",
        exact: false,
      })?.state.status,
    ).toBe("success"),
  );
  rerender();
  expect(result.current.garden).toBeUndefined();
  expect(result.current.interactiveTheme).toBeUndefined();
});
