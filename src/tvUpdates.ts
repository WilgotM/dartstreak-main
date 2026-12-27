// Production HTML is no-store. A resumed WebView can still hold an old
// document in memory, so compare Vite's hashed entry on return to the hub.
export function watchTVUpdates() {
  if (location.origin !== "https://dartstreak.pages.dev") return;
  const selector = 'script[type="module"][src^="/assets/"]';
  const current = document.querySelector(selector)?.getAttribute("src");
  if (!current) return;
  const idle = () =>
    document.visibilityState === "visible" &&
    !!document.querySelector(".game-list") &&
    !document.querySelector("dialog[open],[role=dialog],[role=alertdialog]");
  let checking = false;
  async function check() {
    if (checking || !idle()) return;
    checking = true;
    try {
      const response = await fetch("/", { cache: "no-store" });
      if (!response.ok) return;
      const html = new DOMParser().parseFromString(
        await response.text(),
        "text/html",
      );
      const latest = html.querySelector(selector)?.getAttribute("src");
      if (latest && latest !== current && idle()) location.reload();
    } catch {
      // Keep the loaded version usable offline.
    } finally {
      checking = false;
    }
  }
  document.addEventListener("visibilitychange", check);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) void check();
  });
}
