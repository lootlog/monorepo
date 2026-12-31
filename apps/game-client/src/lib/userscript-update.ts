function detectUserscriptUpdate() {
  const bundle = import.meta.env.VITE_GAME_CLIENT_URL;
  const script = document.currentScript;

  if (
    import.meta.env.MODE !== "production" ||
    !bundle ||
    !(script instanceof HTMLScriptElement) ||
    !script.src ||
    script.dataset.lootlogPreload === "true"
  )
    return null;

  try {
    const trusted = new URL(bundle);
    const loaded = new URL(script.src);

    if (
      trusted.protocol !== "https:" ||
      trusted.username ||
      trusted.password ||
      loaded.origin !== trusted.origin ||
      loaded.pathname !== trusted.pathname ||
      !(loaded.searchParams.get("v") || loaded.searchParams.get("ts"))
    )
      return null;

    return new URL("entrypoint.user.js", trusted).href;
  } catch {
    return null;
  }
}

export const USERSCRIPT_UPDATE_URL = detectUserscriptUpdate();
