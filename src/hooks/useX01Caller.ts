import { useEffect, useRef } from "react";
import type { X01Match } from "@/lib/x01Match";
import { RUSS_BRAY_GAME_ON, russBrayScore } from "@/lib/x01Caller";

// Announces "game on" when a leg starts and the visit total once a visit ends.
export default function useX01Caller(match: X01Match | null, enabled: boolean, playClip: (url: string) => void) {
  const previous = useRef<X01Match | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = match;
    if (!match || !enabled) return;
    const startedLeg = !before || before.legNumber !== match.legNumber || (before.phase === "matchEnd" && match.phase !== "matchEnd");
    if (startedLeg) { void playClip(RUSS_BRAY_GAME_ON); return; }
    if (before.phase === "throwing" && match.phase !== "throwing") void playClip(russBrayScore(match.visitScore));
  }, [enabled, match, playClip]);
}
