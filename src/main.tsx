import { local } from "@/lib/preferences";
import { createRoot } from "react-dom/client";
import { ready } from "@/i18n";
import App from "@/App";
import "@/index.css";
import "@/styles/tv.css";
import { isTV } from "@/tv";
import { startTVNavigation } from "@/tvNavigation";
import { watchTVUpdates } from "@/tvUpdates";
import { initAnalytics } from "@/lib/analytics";

// Retain links saved by the old hash-based PWA without consuming Supabase's OAuth fragment.
if (
  location.pathname === "/" &&
  /^#\/(?!\/)[a-z0-9/-]*$/i.test(location.hash)
) {
  history.replaceState(null, "", location.hash.slice(1));
}
// Retire the obsolete preference without touching the Supabase session.
local.set("dartCursor", null);

if (isTV) {
  document.documentElement.classList.add("tv");
  startTVNavigation();
  watchTVUpdates();
}

void ready.then(() => {
  initAnalytics();
  createRoot(document.getElementById("root")!).render(<App />);
});
