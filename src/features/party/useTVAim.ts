import { useRef, useState, type KeyboardEvent } from "react";
import { isTV } from "@/tv";

// The Android bridge sends a fresh keydown for every repeat.
export function useTVAim() {
  const [armed, setArmed] = useState(false);
  const last = useRef({ key: "", time: 0, count: 0 });
  function adjust(event: KeyboardEvent<HTMLButtonElement>) {
    if (!isTV) return 1;
    if (event.key === "Escape") {
      setArmed(false);
      return 0;
    }
    if (!armed) {
      if (event.key === "Enter") {
        event.preventDefault();
        setArmed(true);
      }
      return 0;
    }
    const now = performance.now();
    const prev = last.current;
    const count = prev.key === event.key && now - prev.time < 180 ? prev.count + 1 : 1;
    last.current = { key: event.key, time: now, count };
    return count > 4 ? 8 : 1;
  }
  return { armed, adjust, reset: () => setArmed(false) };
}
