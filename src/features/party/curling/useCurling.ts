import { useCallback, useEffect, useReducer, useState } from "react";
import { isTV } from "@/tv";
import { setManualOverride, useBoard, useBoardState } from "@/features/scoring/useBoard";
import useMatchScreen from "../useMatchScreen";
import { boardShot, type Shot } from "../dartPosition";
import { botShot, playerOf, type Game } from "./game";
import { needsEntry, reduceSession, session, timing } from "./session";

export default function useCurling(initial: Game, paused: boolean) {
  const [state, dispatch] = useReducer(reduceSession, initial, session);
  const { game, play, last, pending } = state;
  const [motion] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)"));
  const [reduced, setReduced] = useState(!!motion?.matches);
  useEffect(() => {
    const update = () => setReduced(motion.matches);
    motion?.addEventListener?.("change", update);
    return () => motion?.removeEventListener?.("change", update);
  }, [motion]);
  useMatchScreen(!game.complete);
  const bot = playerOf(game).botLevelId;
  const board = useBoardState();
  const physical = !!board.darts.length || board.unread;
  const [occupied, setOccupied] = useState(physical);
  const missing = needsEntry(state);
  const queued = !!pending.length;
  const done = game.count === 3;
  const { automatic } = useBoard({
    enabled: !bot && !game.complete && !occupied,
    onDart: (dart) => dispatch({ type: "receive", input: boardShot(dart), immediate: !paused }),
    onUnread: () => dispatch({ type: "receive", input: "unread" }),
    onClear: () => {
      setOccupied(false);
      if (!bot && !occupied && (game.count || queued))
        dispatch({ type: "receive", input: "clear" });
    },
  });
  useEffect(() => {
    if (!physical) setOccupied(false);
    else if (!automatic || bot || game.complete) setOccupied(true);
  }, [automatic, bot, game.complete, physical]);

  // Queue through animations and dialogs. A fast takeout stays behind every
  // dart it cleared, and reopening a menu cannot replay an earlier visit.
  useEffect(() => {
    if (!paused && !play && queued && !missing) dispatch({ type: "process" });
  }, [paused, play, queued, pending, missing]);
  useEffect(() => {
    if (!play) return;
    const { reveal, duration } = timing(play, reduced);
    const show = window.setTimeout(() => dispatch({ type: "reveal", play }), reveal);
    const end = window.setTimeout(() => dispatch({ type: "settle", play }), duration);
    return () => { clearTimeout(show); clearTimeout(end); };
  }, [play, reduced]);
  useEffect(() => {
    if (paused || game.complete || queued || play || (!bot && (!done || automatic))) return;
    const timer = window.setTimeout(() =>
      dispatch({ type: "receive", input: done ? "clear" : botShot(game) }), done ? 240 : 960);
    return () => clearTimeout(timer);
  }, [paused, game, queued, play, done, bot, automatic]);

  const skip = useCallback(() => {
    if (play?.replay) dispatch({ type: "settle", play });
  }, [play]);
  const live = automatic && !bot && !game.complete && !missing;
  const status = board.status === "unknown" && board.unread ? "ready" : board.status;
  const problem = live && status !== "ready" && status !== "takeout" ? status : null;
  const waiting = live && (occupied || status === "takeout" || (done && physical));
  const free = !play && !queued;
  return {
    ...state, bot, skip, reduced, problem, waiting, missing, automatic,
    configured: board.mode === "board",
    canAim: free && !bot && !done && !problem && !waiting && !game.complete,
    manual: !isTV && !paused && !bot && !done && ((!automatic && free) || missing),
    canAdvance: !bot && automatic && free && done && !game.complete && !physical && !waiting,
    canReplay: !!last?.flight.duration && free && (!bot || game.complete),
    canUndo: !!last && !playerOf(last.before).botLevelId && free && (!automatic || !physical),
    deliver: (shot: Shot) => dispatch(missing ? { type: "fill", shot } : { type: "receive", input: shot }),
    advance: () => dispatch({ type: "receive", input: "clear" }),
    replay: () => dispatch({ type: "replay" }),
    undo: () => dispatch({ type: "undo" }),
    toggleManual: () => {
      if (!automatic) setOccupied(physical);
      setManualOverride(automatic);
    },
  };
}
