import {
  subscribeAuraMenu,
  type AuraMenuEvent,
} from "./aura-menu-runtime-adapter";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

it("observes a native NI selection before the game replaces the menu, even if the aura throws", async () => {
  const layer = document.createElement("div");
  const canvas = document.createElement("canvas");
  canvas.id = "GAME_CANVAS";
  canvas.getBoundingClientRect = () => new DOMRect(100, 0, 400, 400);
  document.body.append(canvas, layer);
  vi.stubGlobal("Engine", { interface: { get$popUpLayer: () => [layer] } });
  vi.stubGlobal("getClickEventName", () => "touchend");
  vi.spyOn(console, "warn").mockImplementation(() => {});

  const menu = document.createElement("div");
  menu.className = "popup-menu show";
  menu.getBoundingClientRect = () => new DOMRect(100, 0, 100, 80);
  const list = document.createElement("div");
  list.className = "popup-menu__list";
  const item = document.createElement("div");
  item.className = "menu-item";
  const icon = document.createElement("span");
  item.append(icon);
  list.append(item);
  menu.append(list);
  layer.append(menu);

  const submenu = document.createElement("div");
  submenu.className = "popup-menu show";
  submenu.getBoundingClientRect = () => new DOMRect(280, 0, 100, 80);
  item.addEventListener("touchend", (event) => {
    event.stopPropagation();

    if (!event.defaultPrevented) layer.replaceChildren(submenu);
  });

  const events: AuraMenuEvent[] = [];

  const stop = subscribeAuraMenu(true, (event) => {
    events.push(event);

    if (event.type === "select") throw new Error("animation unavailable");
  });

  try {
    icon.click();
    icon.dispatchEvent(
      new Event("touchend", { bubbles: true, cancelable: true }),
    );
    await Promise.resolve();
    expect(events).toEqual([
      { type: "open", side: -1 },
      { type: "select" },
      { type: "open", side: 1 },
    ]);
    submenu.remove();
    await Promise.resolve();
    expect(events.at(-1)).toEqual({ type: "close" });
  } finally {
    stop?.();
  }
});

it("tracks the reused SI menu through fades, selections and programmatic dismissal", async () => {
  const game = { menu: false };
  vi.stubGlobal("g", game);
  const hero = document.createElement("div");
  hero.id = "hero";
  hero.getBoundingClientRect = () => new DOMRect(384, 0, 32, 48);
  const menu = document.createElement("div");
  menu.id = "hmenu";
  menu.getBoundingClientRect = () => new DOMRect(410, 0, 100, 60);
  document.body.append(hero, menu);
  const events: AuraMenuEvent[] = [];
  const stop = subscribeAuraMenu(false, (event) => events.push(event));

  const show = () => {
    const button = document.createElement("button");
    menu.replaceChildren(button, document.createElement("br"));
    menu.style.opacity = "0.1";
    game.menu = true;

    return button;
  };

  const hide = () => {
    game.menu = false;
    menu.style.opacity = "0.5";
  };

  try {
    const button = show();
    await Promise.resolve();
    menu.style.opacity = "1";
    await Promise.resolve();
    menu.click();
    button.className = "disabled";
    button.click();
    button.className = "";
    button.addEventListener("click", hide);
    button.click();
    await Promise.resolve();
    expect(events).toEqual([
      { type: "open", side: 1 },
      { type: "select" },
      { type: "close" },
    ]);
    show();
    await Promise.resolve();
    hide();
    await Promise.resolve();
    show();
    await Promise.resolve();
    expect(events.slice(3)).toEqual([
      { type: "open", side: 1 },
      { type: "close" },
      { type: "open", side: 1 },
    ]);
  } finally {
    stop?.();
  }

  menu.querySelector("button")?.click();
  hide();
  await Promise.resolve();
  expect(events).toHaveLength(6);
});
