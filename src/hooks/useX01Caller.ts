import { useEffect, useRef } from "react";
import type { X01Match } from "@/lib/x01Match";
import { RUSS_BRAY_GAME_ON, russBrayScore } from "@/lib/x01Caller";

export default function useX01Caller(
  match: X01Match | null,
  enabled: boolean,
  playClip: (url: string) => void,
) {
  const previous = useRef<X01Match | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = match;
    if (!match || !enabled || match === before) return;

    // Undo restores the previous visit snapshot, including the same opponent.
    // A rematch creates both players again, even if it ended in leg one.
    const rematch =
      before?.phase === "matchEnd" && before.players.bot !== match.players.bot;
    if (!before || before.legNumber !== match.legNumber || rematch) {
      void playClip(RUSS_BRAY_GAME_ON);
    } else if (before.phase === "throwing" && match.phase !== "throwing") {
      void playClip(russBrayScore(match.visitScore));
    }
  }, [enabled, match, playClip]);
}
