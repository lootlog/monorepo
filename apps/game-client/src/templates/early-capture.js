(function () {
  "use strict";

  const inject = () => {
    const script = document.createElement("script");

    try {
      script.textContent = "$GAME_CLIENT_EARLY_CAPTURE$";
      document.documentElement.append(script);
    } catch {
    } finally {
      script.remove();
    }
  };

  if (document.documentElement) {
    inject();

    return;
  }

  const observer = new MutationObserver(() => {
    if (!document.documentElement) return;
    disconnect();
    inject();
  });

  const disconnect = () => {
    observer.disconnect();
    document.removeEventListener("lootlog:cancel-early-capture", disconnect);
  };

  document.addEventListener("lootlog:cancel-early-capture", disconnect);
  observer.observe(document, { childList: true });
})();
