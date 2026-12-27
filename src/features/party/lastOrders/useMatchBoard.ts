import { useCallback, useEffect, useState } from "react";
import {
  setManualOverride,
  useBoard,
  useBoardState,
  type BoardDart,
} from "@/features/scoring/useBoard";
import { nextTurn, throwDart, turnComplete, winner, type LastOrdersGame } from "./game";

type BufferedEvent = BoardDart | "unread" | "clear";

export default function useMatchBoard(
  game: LastOrdersGame,
  commit: (next: LastOrdersGame) => void,
  { locked, demo, correcting }: { locked: boolean; demo: boolean; correcting: boolean },
) {
  const board = useBoardState();
  const physicalDarts = board.darts.length > 0 || board.unread;
  const [occupied, setOccupied] = useState(physicalDarts);
  // Keep takeouts in sequence with the hits. The next player may already
  // have thrown by the time the previous player's correction is saved.
  const [buffer, setBuffer] = useState<BufferedEvent[]>([]);
  const queued = buffer.length > 0;
  const missing = buffer[0] === "unread";
  const bot = !!game.players[game.current].botLevelId;
  const won = !!winner(game);
  const done = turnComplete(game);
  const { automatic: connected } = useBoard({
    active: !demo,
    enabled: !bot && !won && !occupied && (queued || ((!locked || correcting) && !done)),
    onUnread: () => setBuffer([...buffer, "unread"]),
    onDart: (dart) => {
      if (queued || correcting) setBuffer([...buffer, dart]);
      else commit(throwDart(game, dart));
    },
    onClear: () => {
      setOccupied(false);
      if (bot || won || (!game.darts.length && !queued)) return;
      if (locked || queued) setBuffer([...buffer, "clear"]);
      else commit(nextTurn(game));
    },
  });
  const automatic = connected && !demo;
  const hasDarts = automatic && physicalDarts;
  const waiting =
    automatic && !bot && (occupied || board.status === "takeout" || (done && hasDarts));
  const canAdvance = !bot && !won && !hasDarts && !queued && game.darts.length > 0;

  // Replay up to the next unresolved marker. Discard excess hits after a
  // cap/spill, but keep the takeout and any hits belonging to the next visit.
  const resume = useCallback(
    (next: LastOrdersGame, start: number) => {
      if (next.players[next.current].botLevelId || winner(next)) {
        setBuffer([]);
        return next;
      }
      let index = start;
      for (; index < buffer.length; index++) {
        const event = buffer[index];
        if (event === "clear") break;
        if (turnComplete(next)) continue;
        if (event === "unread") break;
        next = throwDart(next, event);
      }
      setBuffer(buffer.slice(index));
      return next;
    },
    [buffer],
  );

  useEffect(() => {
    if (!automatic || locked || !queued || missing) return;
    const cleared = buffer[0] === "clear";
    const next = cleared ? resume(nextTurn(game), 1) : resume(game, 0);
    if (next !== game) commit(next);
  }, [automatic, buffer, commit, game, locked, missing, queued, resume]);

  // Pre-game darts and hits during a bot's visit must be removed before play.
  useEffect(() => {
    if (!physicalDarts) setOccupied(false);
    else if (bot || !automatic || (locked && !game.darts.length && !queued)) setOccupied(true);
    if (queued && !automatic) setBuffer([]);
  }, [automatic, bot, physicalDarts, game.darts.length, locked, queued]);

  const status = missing
    ? "unknown"
    : board.status === "unknown" && board.unread
      ? "ready"
      : board.status;
  const problem =
    automatic && !bot && !won && status !== "ready" && status !== "takeout" ? status : null;

  return {
    automatic,
    waiting,
    canAdvance,
    problem,
    missing,
    configured: board.mode === "board",
    blocked:
      automatic &&
      !missing &&
      (occupied || (board.status === "takeout" && !game.darts.length)),
    afterEntry: (next: LastOrdersGame) => {
      if (!missing) return next;
      if (!turnComplete(next) && next.darts.length === game.darts.length) return next;
      return resume(next, 1);
    },
    cancelTakeout: () => setBuffer([]),
    toggleManual: () => {
      if (!automatic) setOccupied(physicalDarts);
      setManualOverride(automatic);
    },
  };
}
