import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createNativeRuntime } from "@/test/native-runtime";
import "./information-settings-tab";

const commitSha = "1234567890abcdef1234567890abcdef12345678";

const buildTimestamp = "2026-07-23T10:20:30.000Z";

const bundleUrl = "https://cdn.lootlog.test/@lootlog/game-client.user.js";

const loadUserscript = async (src: string, preload = false) => {
  const script = document.createElement("script");
  script.src = src;

  if (preload) script.dataset.lootlogPreload = "true";

  const currentScript = vi
    .spyOn(document, "currentScript", "get")
    .mockReturnValue(script);

  const { InformationSettingsTab } = await import("./information-settings-tab");
  currentScript.mockReturnValue(null);

  return InformationSettingsTab;
};

describe("InformationSettingsTab", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("VITE_COMMIT_SHA", commitSha);
    vi.stubEnv("VITE_BUILD_TIMESTAMP", buildTimestamp);
    vi.stubEnv("VITE_GAME_CLIENT_PACKAGE_VERSION", "1.0.1");
    vi.stubEnv("VITE_GAME_CLIENT_URL", bundleUrl);
    vi.stubEnv("MODE", "production");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it.each(["v=1.2.3", "ts=123456"])(
    "offers the trusted installer for the old loader with %s",
    async (query) => {
      const Information = await loadUserscript(`${bundleUrl}?${query}`);
      render(<Information />);
      expect(screen.getByRole("link")).toHaveAttribute(
        "href",
        "https://cdn.lootlog.test/@lootlog/entrypoint.user.js",
      );
    },
  );

  it.each([
    ["updated loader", `${bundleUrl}?v=1.0`, true],
    ["direct bundle", bundleUrl, false],
    [
      "another origin",
      "https://other.test/@lootlog/game-client.user.js?v=1",
      false,
    ],
    ["another bundle", "https://cdn.lootlog.test/other.user.js?v=1", false],
  ] as const)("suppresses the prompt for %s", async (_loader, src, preload) => {
    const Information = await loadUserscript(src, preload);
    render(<Information />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it.each([
    undefined,
    "invalid",
    "http://cdn.lootlog.test/game-client.user.js",
  ])(
    "keeps settings usable without advertising an unsafe installer for %s",
    async (url) => {
      vi.stubEnv("VITE_GAME_CLIENT_URL", url);
      const Information = await loadUserscript(`${url ?? bundleUrl}?v=1`);
      render(<Information />);
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
    },
  );

  it("hides the loader update when the extension takes over", async () => {
    const Information = await loadUserscript(`${bundleUrl}?v=1`);
    const { createRealtimeTest } = await import("@/test/realtime-test");
    createRealtimeTest();
    render(<Information />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("remembers a dismissed chat update while keeping the installer in settings", async () => {
    const user = userEvent.setup();
    const Information = await loadUserscript(`${bundleUrl}?v=1.0`);
    const { Chat } = await import("@/features/chat/chat");
    const { useWindowsStore } = await import("@/store/windows.store");

    const { createChatTestWrapper } =
      await import("@/features/chat/chat-test-wrapper");

    const { wrapper } = createChatTestWrapper();
    useWindowsStore.getState().setOpen("chat", true);
    const chat = render(<Chat />, { wrapper });
    const update = () => screen.queryByRole("link", { name: /Tampermonkey/ });
    expect(update()).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Zamknij komunikat" }));
    expect(update()).not.toBeInTheDocument();
    chat.unmount();
    render(<Chat />, { wrapper });
    expect(update()).not.toBeInTheDocument();
    render(<Information />);
    expect(update()).toBeInTheDocument();
  });

  it("shows the current client build metadata", async () => {
    const { InformationSettingsTab } =
      await import("./information-settings-tab");

    render(<InformationSettingsTab />);

    const formattedBuildTimestamp = new Intl.DateTimeFormat("pl-PL", {
      dateStyle: "medium",
      timeStyle: "medium",
      timeZone: "UTC",
    }).format(new Date(buildTimestamp));

    expect(screen.getByText("1.0.1")).toBeInTheDocument();
    expect(screen.getByText(commitSha)).toBeInTheDocument();
    expect(screen.getByText("production")).toBeInTheDocument();
    expect(screen.getByText(formattedBuildTimestamp)).toBeInTheDocument();
  });

  it("shows a fallback without a copy action when commit sha is unavailable", async () => {
    vi.stubEnv("VITE_COMMIT_SHA", "");

    const { InformationSettingsTab } =
      await import("./information-settings-tab");

    render(<InformationSettingsTab />);

    expect(screen.getByText("Brak danych")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Kopiuj Commit SHA" }),
    ).not.toBeInTheDocument();
  });

  it("copies one diagnostics bundle that keeps request secrets and identifiers out", async () => {
    const user = userEvent.setup();
    const { useLogsStore } = await import("@/store/logs.store");
    const logs = useLogsStore.getState();

    const actionId = logs.appendAction({
      actionType: "create_timer",
      payload: { note: "private-payload" },
    });

    logs.appendRequest({
      actionId,
      method: "POST",
      endpoint:
        "https://api.lootlog.test/guilds/1180473652345/timers/manual?token=secret-token",
      payload: { note: "private-payload" },
      response: { message: "private-response" },
      statusCode: 500,
      status: "error",
    });

    const { InformationSettingsTab } =
      await import("./information-settings-tab");

    render(<InformationSettingsTab />);

    await user.click(
      screen.getByRole("button", { name: "Kopiuj informacje diagnostyczne" }),
    );

    const report = await navigator.clipboard.readText();
    expect(report).toContain("version: 1.0.1");
    expect(report).toContain(`commit: ${commitSha}`);
    expect(report).toContain(
      "POST api.lootlog.test/guilds/:id/timers/manual -> 500",
    );
    expect(report).not.toContain("1180473652345");
    expect(report).not.toContain("secret-token");
    expect(report).not.toContain("private-payload");
    expect(report).not.toContain("private-response");
  });

  it("copies the current backlog and keeps its peak after startup without exposing packets", async ({
    onTestFinished,
  }) => {
    const user = userEvent.setup();

    const { InformationSettingsTab } =
      await import("./information-settings-tab");

    const { startEarlyCapture } =
      await import("@/lib/margonem-runtime/early-capture");

    const { runtimeEventPipeline, startRuntimeCapture, stopRuntimeCapture } =
      await import("@/lib/margonem-runtime/runtime-event-pipeline");

    const engine = createNativeRuntime();
    vi.stubGlobal("location", new URL("https://luvia.margonem.pl/"));
    vi.stubGlobal("Engine", engine);
    onTestFinished(() => {
      stopRuntimeCapture();
      vi.unstubAllGlobals();
    });

    const now = vi
      .spyOn(Date, "now")
      .mockReturnValue(Date.parse("2026-09-10T12:00:00Z"));

    startEarlyCapture();
    now.mockReturnValue(Date.parse("2026-09-10T12:00:02Z"));
    engine.communication.parseJSON({
      f: { m: ["private-fight"] },
      h: { stasis: 1 },
    });
    now.mockReturnValue(Date.parse("2026-09-10T12:00:04Z"));
    startRuntimeCapture();
    render(<InformationSettingsTab />);

    const copy = screen.getByRole("button", {
      name: "Kopiuj informacje diagnostyczne",
    });

    await user.click(copy);

    const queued = await navigator.clipboard.readText();
    expect(queued).toContain("earlyPackets=1");
    expect(queued).toContain("attachedAt=2026-09-10T12:00:00.000Z");
    expect(queued).toContain("lastPacketAt=2026-09-10T12:00:02.000Z");
    expect(queued).toContain("ready=false pendingPackets=1 pendingFacts=2");
    expect(queued).not.toContain("private-fight");

    runtimeEventPipeline.setReady();
    runtimeEventPipeline.flush();
    await user.click(copy);
    const drained = await navigator.clipboard.readText();
    expect(drained).toContain("ready=true pendingPackets=0 pendingFacts=0");
    expect(drained).toContain("peakPackets=1 peakFacts=2");
    expect(drained).not.toContain("private-fight");
  });

  it("copies the commit sha to the clipboard", async () => {
    const user = userEvent.setup();

    const { InformationSettingsTab } =
      await import("./information-settings-tab");

    render(<InformationSettingsTab />);

    await user.click(screen.getByRole("button", { name: "Kopiuj Commit SHA" }));

    expect(await navigator.clipboard.readText()).toBe(commitSha);
  });
});
