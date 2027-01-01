import { Capability } from "@lootlog/schema/permissions";
// @vitest-environment happy-dom
import "./startup-navigation.fetch.fixtures";
import { sessionQueryOptions } from "@/hooks/auth/use-session-query";
import { getLastGuild, rememberGuild } from "@/lib/last-guild";
import { useAuthRecoveryStore } from "@/store/auth-recovery.store";
import {
  getGetGuildByIdQueryKey,
  getListPinnedEventsQueryKey,
} from "@lootlog/client/main";
import { onlineManager } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { createNavigation, memberFor } from "./startup-navigation.fixtures";

it("uses the guild's permitted landing section after restoration", async () => {
  rememberGuild("user-1", "42");

  const { router } = createNavigation({
    permissions: [Capability.LOOTLOG_TIMERS_READ],
  });

  await router.load();
  expect(router.state.location.pathname).toBe("/42/timers");
});

it("moves the signed-in user's previous guild to the new storage key", async () => {
  const legacyKey = "lootlog:user:user-1:last-organization";
  localStorage.setItem(legacyKey, "42");

  const { router } = createNavigation();
  await router.load();

  expect(router.state.location.pathname).toBe("/42");
  expect(localStorage.getItem("lootlog:user:user-1:last-guild")).toBe("42");
  expect(localStorage.getItem(legacyKey)).toBeNull();
});

it.each([403, 404])(
  "forgets inaccessible guilds after HTTP %s without retrying",
  async (status) => {
    rememberGuild("user-1", "42");

    const { router, requestCount } = createNavigation({
      guildResponse: (path) =>
        path === "/guilds/42"
          ? Response.json({ message: "Unavailable" }, { status })
          : undefined,
    });

    await router.load();
    expect(router.state.location.pathname).toBe("/@me");
    expect(getLastGuild("user-1")).toBeNull();
    expect(requestCount("/guilds/42")).toBe(1);
  },
);

it("rechecks stale guild access before restoring a signed-in user", async () => {
  rememberGuild("user-1", "42");
  let accessRevoked = false;

  const { router, queryClient, requestCount } = createNavigation({
    initialEntry: "/signin",
    guildResponse: (path) =>
      path === "/guilds/42" && accessRevoked
        ? Response.json({ message: "Forbidden" }, { status: 403 })
        : undefined,
  });

  await router.preloadRoute({ to: "/$guildId", params: { guildId: "42" } });
  accessRevoked = true;
  await queryClient.invalidateQueries({
    queryKey: getGetGuildByIdQueryKey({ guildId: "42" }),
  });
  await router.load();
  expect(router.state.location.pathname).toBe("/@me");
  expect(getLastGuild("user-1")).toBeNull();
  expect(requestCount("/guilds/42")).toBe(2);
});

it.each([null, { ...memberFor("42", "user-1"), active: false }])(
  "forgets a guild when its former member no longer has access: %j",
  async (member) => {
    rememberGuild("user-1", "42");

    const { router } = createNavigation({
      guildResponse: (path) =>
        path === "/guilds/42/members/@me" ? Response.json(member) : undefined,
    });

    await router.load();
    expect(router.state.location.pathname).toBe("/@me");
    expect(getLastGuild("user-1")).toBeNull();
  },
);

it("restores an owner's guild even without an active membership record", async () => {
  rememberGuild("user-1", "42");

  const { router } = createNavigation({
    permissions: [Capability.OWNER],
    guildResponse: (path) =>
      path === "/guilds/42/members/@me" ? Response.json(null) : undefined,
  });

  await router.load();
  expect(router.state.location.pathname).toBe("/42");
});

it.each([401, 403])(
  "preserves the remembered guild during HTTP %s session recovery",
  async (status) => {
    rememberGuild("user-1", "42");

    const { router } = createNavigation({
      guildResponse: (path) =>
        path === "/guilds/42"
          ? Response.json(
              { message: "Session expired", requiresReauth: status === 403 },
              { status },
            )
          : undefined,
    });

    await router.load();
    expect(router.state.location.pathname).toBe("/@me");
    expect(getLastGuild("user-1")).toBe("42");
    expect(useAuthRecoveryStore.getState().failure).toMatchObject({ status });
  },
);

it.each(["network", "server", "offline"])(
  "opens the dashboard without forgetting or retrying after a %s failure",
  async (failure) => {
    rememberGuild("user-1", "42");

    const { router, queryClient, requestCount } = createNavigation({
      guildResponse: (path) => {
        if (path !== "/guilds/42") return undefined;

        if (failure === "server")
          return Response.json({ message: "Unavailable" }, { status: 503 });
        throw new TypeError("Failed to fetch");
      },
    });

    if (failure === "offline") {
      await queryClient.fetchQuery(sessionQueryOptions);
      onlineManager.setOnline(false);
    }

    await router.load();
    expect(router.state.location.pathname).toBe("/@me");
    expect(getLastGuild("user-1")).toBe("42");
    expect(requestCount("/guilds/42")).toBe(1);
  },
);

it.each([null, "not-an-id", "../../signin"])(
  "keeps the dashboard usable with a missing or invalid preference: %s",
  async (stored) => {
    if (stored !== null)
      localStorage.setItem("lootlog:user:user-1:last-guild", stored);
    const { router, requestCount } = createNavigation();
    await router.load();
    expect(router.state.location.pathname).toBe("/@me");
    expect(requestCount(`/guilds/${stored}`)).toBe(0);
  },
);

it("keeps navigation usable when browser storage is blocked", async () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("Storage blocked", "SecurityError");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Storage blocked", "SecurityError");
  });
  const { router } = createNavigation();
  await router.load();
  expect(router.state.location.pathname).toBe("/@me");
  await router.navigate({ href: "/42" });
  expect(
    router.state.matches.every((match) => match.status === "success"),
  ).toBe(true);
});

it("returns to the dashboard even if the inaccessible preference cannot be removed", async () => {
  rememberGuild("user-1", "42");
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
    throw new DOMException("Storage blocked", "SecurityError");
  });

  const { router } = createNavigation({
    guildResponse: (path) =>
      path === "/guilds/42"
        ? Response.json({ message: "Not found" }, { status: 404 })
        : undefined,
  });

  await router.load();
  expect(router.state.location.pathname).toBe("/@me");
  expect(
    router.state.matches.every((match) => match.status === "success"),
  ).toBe(true);
});

it("opens a guild with its sidebar pins and loot list already loaded", async () => {
  let answerPinnedEvents: (response: Response) => void = () => undefined;

  const pinnedEvents = new Promise<Response>((resolve) => {
    answerPinnedEvents = resolve;
  });

  const { router, queryClient } = createNavigation({
    permissions: [
      Capability.LOOTLOG_LOOTS_READ,
      Capability.LOOTLOG_EVENTS_READ,
    ],
    guildResponse: (path) => {
      if (path === "/guilds/42/pinned-events") return pinnedEvents;

      if (path === "/guilds/42/events" || path === "/guilds/42/worlds")
        return Response.json([]);

      if (path === "/guilds/42/loots")
        return Response.json({ items: [], nextCursor: null });

      return undefined;
    },
  });

  await router.load();
  let opened = false;

  const opening = router
    .navigate({ href: "/42?rarities=legendary" })
    .then(() => {
      opened = true;
    });

  await vi.waitFor(() =>
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: ["/guilds/42/loots"], exact: false })?.state.data,
    ).toBeDefined(),
  );
  expect(opened).toBe(false);
  answerPinnedEvents(Response.json([]));
  await opening;

  expect(
    queryClient.getQueryData(getListPinnedEventsQueryKey({ guildId: "42" })),
  ).toEqual([]);
  expect(
    queryClient
      .getQueryCache()
      .find({ queryKey: ["/guilds/42/loots"], exact: false })?.state.data,
  ).toBeDefined();
});
