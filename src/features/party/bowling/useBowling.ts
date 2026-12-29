import { isTV } from "@/tv";
import type { RollRequest, RollResult } from "./roll.worker";
import { useRef, useEffect, useMemo, useReducer, useState } from "react";
import { setManualOverride, useBoard, useBoardState } from "@/features/scoring/useBoard";
import useMatchScreen from "../useMatchScreen";
import type { PartyPlayer } from "../usePartyPlayers";
import { botShot, suggest } from "./aim";
import { editableSeat, frameOf, laneOf, playerOf, rackOf, startGame, visitOver } from "./game";
import { boardShot, type Lane, type Shot } from "./lane";
import { needsEntry, reduceSession, session, timing } from "./session";

function useReducedMotion() {
  const [query] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)"));
  const [reduced, setReduced] = useState(!!query?.matches);
  useEffect(() => {
    const update = () => setReduced(query.matches);
    query?.addEventListener?.("change", update);
    return () => query?.removeEventListener?.("change", update);
  }, [query]);
  return reduced;
}

export default function useBowling(
  players: PartyPlayer[],
  lanes: Lane[],
  paused: boolean,
  menuOpen = false,
) {
  const locked = paused || menuOpen;
  const [state, dispatch] = useReducer(reduceSession, null, () =>
    session(startGame(players, lanes)),
  );
  const { game, play, pending, last, revealed } = state;
  const reduced = useReducedMotion();
  const bot = playerOf(game).botLevelId;
  const done = visitOver(game);
  const missing = needsEntry(state);
  const queued = !!pending.length;
  const lane = laneOf(game);
  const mask = rackOf(frameOf(game));
  const guide = useMemo(() => state.guide ?? suggest(lane, mask), [state.guide, lane, mask]);
  const worker = useRef<Worker | null>(null);
  const request = useRef(0);

  useEffect(() => {
    if (!isTV || typeof Worker === "undefined") return;
    try {
      const current = new Worker(new URL("./roll.worker.ts", import.meta.url), { type: "module" });
      worker.current = current;
      current.onerror = () => {
        worker.current = null;
        current.terminate();
      };
      return () => {
        current.terminate();
        worker.current = null;
      };
    } catch {
      // WebViews that prohibit workers still use the same synchronous solver.
      worker.current = null;
    }
  }, []);
  useMatchScreen(!game.complete);

  const board = useBoardState();
  const physical = board.darts.length > 0 || board.unread;
  const [occupied, setOccupied] = useState(physical);
  const { automatic } = useBoard({
    enabled: !bot && !game.complete && !occupied,
    onDart: (dart) => dispatch({ type: "receive", input: boardShot(dart) }),
    onUnread: () => dispatch({ type: "receive", input: "unread" }),
    onClear: () => {
      setOccupied(false);
      if (!bot && !occupied && (frameOf(game).length || queued))
        dispatch({ type: "receive", input: "clear" });
    },
  });
  useEffect(() => {
    if (!physical) setOccupied(false);
    else if (!automatic || bot || game.complete) setOccupied(true);
  }, [automatic, bot, game.complete, physical]);

  // Key the job to the head of the queue, not its length. A second dart
  // or takeout received while calculating must not restart the first shot.
  const input = pending[0];
  useEffect(() => {
    if (locked || play || !input || missing) return;
    const current = worker.current;
    if (!current || typeof input === "string" || done) {
      dispatch({ type: "process" });
      return;
    }
    const id = ++request.current;
    let active = true;
    function finish() {
      if (!active) return false;
      active = false;
      clearTimeout(timeout);
      current.onmessage = current.onerror = current.onmessageerror = null;
      return true;
    }
    function fallback() {
      if (!finish()) return;
      current.terminate();
      worker.current = null;
      dispatch({ type: "process" });
    }
    const timeout = window.setTimeout(fallback, 2500);
    current.onmessage = ({ data }: MessageEvent<RollResult>) => {
      if (id !== data.id || !finish()) return;
      dispatch({ type: "process", prepared: { game, shot: input, flight: data.flight, guide: data.guide } });
    };
    current.onerror = current.onmessageerror = fallback;
    try {
      current.postMessage({ id, lane, mask, shot: input } satisfies RollRequest);
    } catch {
      fallback();
    }
    return () => { finish(); };
  }, [locked, play, input, missing, done, game, lane, mask]);

  // A throw already rolling finishes behind a dialog. Later inputs wait for
  // its dismissal. This keeps the audio, camera and the real board in sync.
  useEffect(() => {
    if (!play) return;
    const { reveal, duration } = timing(play, reduced);
    const show = window.setTimeout(() => dispatch({ type: "reveal", play }), reveal);
    const settle = window.setTimeout(() => dispatch({ type: "settle", play }), duration);
    return () => {
      clearTimeout(show);
      clearTimeout(settle);
    };
  }, [play, reduced]);

  useEffect(() => {
    if (locked || game.complete || queued || play || (!bot && (automatic || !done))) return;
    const id = window.setTimeout(
      () => {
        dispatch({ type: "receive", input: done ? "clear" : botShot(guide, bot) });
      },
      done ? 310 : 1250,
    );
    return () => clearTimeout(id);
  }, [locked, game, queued, play, automatic, done, bot, guide]);

  const live = automatic && !bot && !game.complete && !missing;
  const waiting = live && (occupied || board.status === "takeout" || (done && physical));
  const status = board.status === "unknown" && board.unread ? "ready" : board.status;
  const problem = live && status !== "ready" && status !== "takeout" ? status : null;
  const free = !play && !queued;
  return {
    game,
    play,
    reduced,
    last,
    revealed,
    guide,
    waiting,
    missing,
    automatic,
    problem,
    manual: !paused && !bot && !automatic && !done && free,
    canAdvance: !bot && free && automatic && done && !game.complete && !physical && !waiting,
    canEdit: !!editableSeat(game) && free,
    canReplay: !!last && !last.flight.line.miss && free && (!bot || game.complete),
    configured: board.mode === "board",
    toggleManual: () => {
      if (!automatic) setOccupied(physical);
      setManualOverride(automatic);
    },
    roll: (shot: Shot) => dispatch({ type: "receive", input: shot }),
    fill: (shot: Shot) => dispatch({ type: "fill", shot }),
    edit: (index: number, shot: Shot) => dispatch({ type: "edit", index, shot }),
    undo: () => dispatch({ type: "undo" }),
    replay: () => dispatch({ type: "replay" }),
    advance: () => dispatch({ type: "receive", input: "clear" }),
  };
}
