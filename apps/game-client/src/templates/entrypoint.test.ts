import { readFileSync } from "node:fs";
import path from "node:path";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const loaderSource = readFileSync(
  path.resolve(process.cwd(), "src/templates/entrypoint.js"),
  "utf8",
)
  .replace("$GAME_CLIENT_URL$", "https://cdn.lootlog.test/game-client.user.js")
  .replace("$GAME_CLIENT_VERSION$", "1.2.3");

const localLoaderSource = readFileSync(
  path.resolve(process.cwd(), "src/templates/local-entrypoint.js"),
  "utf8",
).replace("$GAME_CLIENT_LOCAL_BUNDLE_URL$", "http://127.0.0.1:4173/bundle.js");

const observeLoads = () => {
  const scripts: HTMLScriptElement[] = [];
  const preloads: HTMLLinkElement[] = [];
  vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
    if (node instanceof HTMLScriptElement) scripts.push(node);

    if (node instanceof HTMLLinkElement) preloads.push(node);

    return node;
  });

  return { scripts, preloads };
};

afterEach(() => {
  vi.restoreAllMocks();
  document.getElementById("lootlog-loader-notice")?.remove();
});

describe("userscript loader", () => {
  it.each(["before", "after"])(
    "preloads at startup %s the head appears and waits for DOM readiness to execute",
    async (start) => {
      vi.spyOn(document, "readyState", "get").mockReturnValue("loading");
      const { scripts, preloads } = observeLoads();
      const head = document.head;

      if (start === "before") head.remove();

      try {
        new Function(loaderSource)();
      } finally {
        if (start === "before") document.documentElement.prepend(head);
      }

      await waitFor(() => expect(preloads).toHaveLength(1));
      expect(scripts).toHaveLength(0);
      expect(preloads).toMatchObject([
        {
          rel: "preload",
          as: "script",
          href: "https://cdn.lootlog.test/game-client.user.js?v=1.2.3",
        },
      ]);

      document.dispatchEvent(new Event("DOMContentLoaded"));
      expect(scripts).toMatchObject([
        { src: preloads[0]!.href, dataset: { lootlogPreload: "true" } },
      ]);
    },
  );

  it("holds a fast local download until the game document is ready", () => {
    vi.spyOn(document, "readyState", "get").mockReturnValue("loading");
    const { scripts } = observeLoads();
    const request = vi.fn();
    new Function("GM_xmlhttpRequest", localLoaderSource)(request);
    expect(request).toHaveBeenCalledOnce();
    request.mock.calls[0]![0].onload({ status: 200, responseText: "" });
    expect(scripts).toHaveLength(0);
    document.dispatchEvent(new Event("DOMContentLoaded"));
    expect(scripts).toHaveLength(1);
    scripts[0]!.dispatchEvent(new Event("load"));
  });

  it("explains a blocked bundle instead of failing silently", () => {
    vi.spyOn(document, "readyState", "get").mockReturnValue("complete");
    const { scripts, preloads } = observeLoads();
    const release = vi.fn();
    document.addEventListener("lootlog:cancel-early-capture", release, {
      once: true,
    });
    new Function(loaderSource)();
    expect(preloads).toHaveLength(0);
    expect(scripts).toHaveLength(1);
    scripts[0]!.dispatchEvent(new Event("error"));
    expect(release).toHaveBeenCalledOnce();

    const notice = screen.getByRole("alert");
    expect(
      within(notice).getByText("Nie udało się wczytać Lootloga"),
    ).toBeInTheDocument();

    within(notice).getByRole("button", { name: "Zamknij komunikat" }).click();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
