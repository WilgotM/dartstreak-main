import { useEffect } from "react";

// With automatic scoring there may be no keyboard or pointer activity for
// an entire match. Browsers release the lock when the tab loses visibility.
export default function useMatchScreen(playing: boolean) {
  useEffect(() => {
    if (!playing || !navigator.wakeLock) return;
    let active = true;
    let lock: WakeLockSentinel | undefined;
    let requesting = false;

    const keepAwake = async () => {
      if (document.hidden || requesting || (lock && !lock.released)) return;
      requesting = true;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (active && !document.hidden) lock = next;
        else await next.release();
      } catch {
        // The user agent can decline, e.g. in power-saving mode.
      } finally {
        requesting = false;
      }
    };

    void keepAwake();
    document.addEventListener("visibilitychange", keepAwake);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", keepAwake);
      if (lock && !lock.released) void lock.release().catch(() => {});
    };
  }, [playing]);
}
