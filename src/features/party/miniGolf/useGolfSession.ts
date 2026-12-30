import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { setManualOverride, useBoard, useBoardState } from "@/features/scoring/useBoard";
import useMatchScreen from "../useMatchScreen";
import { courseOf, playerOf, strokeLimit, visitOver, type Game, type Hole, type Solver } from "./game";
import { session, needsEntry, reduceSession, strokeFor } from "./session";
import type { Stroke } from "./physics";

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

export default function useGolfSession<H extends Hole>(
  start: () => Game<H>,
  paused: boolean,
  cameraMoves = false,
  menuOpen = false,
) {
  const [state, dispatch] = useReducer(reduceSession<H>, null, () => session(start()));
  const { game, pending, play } = state;
  const golfer = playerOf(game);
  const bot = golfer.botLevelId;
  const done = visitOver(game);
  const missing = needsEntry(state);
  const queued = pending.length > 0;
  const reduced = useReducedMotion();
  const speed = reduced ? 16 : game.engine.speed;
  const world = courseOf(game).world;
  const limit = strokeLimit(courseOf(game));
  const [arrived, setArrived] = useState(world);
  const { hole, current: player } = game;
  const [shown, setShown] = useState({ hole: -1, player: -1 });
  const transition =
    !cameraMoves || reduced || game.complete
      ? null
      : shown.hole !== hole
        ? ("intro" as const)
        : shown.player !== player
          ? ("handoff" as const)
          : null;
  const arrive = useCallback(() => setShown({ hole, player }), [hole, player]);
  const travelling = cameraMoves ? !!transition : arrived !== world && !reduced;
  // Continue collecting board events during the flyover. Process them in
  // order only after the next green and aiming guide are visible.
  useEffect(() => {
    if (cameraMoves) {
      // The 3D renderer signals arrival after its final frame. Keep the
      // baseline current if motion is disabled halfway through a round.
      if (reduced) arrive();
      return;
    }
    if (world === arrived) return;
    if (!travelling) {
      setArrived(world);
      return;
    }
    const timer = window.setTimeout(() => setArrived(world), 1900);
    return () => window.clearTimeout(timer);
  }, [world, arrived, travelling, cameraMoves, reduced, arrive]);
  const locked = paused || travelling || menuOpen;
  useMatchScreen(!game.complete);

  const board = useBoardState();
  const physical = board.darts.length > 0 || board.unread;
  const [occupied, setOccupied] = useState(physical);
  const { automatic } = useBoard({
    // A second throw or even the next visit can arrive during an animation.
    // Defer scoring, never the physical events that determine their order.
    enabled: !bot && !game.complete && !occupied,
    onDart: (dart) => dispatch({ type: "receive", input: dart }),
    onUnread: () => dispatch({ type: "receive", input: "unread" }),
    onClear: () => {
      setOccupied(false);
      if (!bot && !occupied && (game.darts.length || queued))
        dispatch({ type: "receive", input: "clear" });
    },
  });

  // A live board is still being observed while playing manually. Those darts
  // and any thrown during Dartbot's visit must be pulled before taking aim.
  useEffect(() => {
    if (!physical) setOccupied(false);
    else if (!automatic || bot || game.complete) setOccupied(true);
  }, [automatic, bot, physical, game.complete]);

  const solver = useRef<Solver<H> | null>(null);
  useEffect(() => {
    const current = game.engine.createSolver?.();
    solver.current = current;
    return () => {
      current?.dispose();
      solver.current = null;
    };
  }, [game.engine]);

  const course = courseOf(game);
  useEffect(() => {
    solver.current?.warm(course);
  }, [course, game.engine]);

  // Appending a dart or takeout must not cancel the throw already in flight.
  // For synchronous inputs also advance past consecutive identical markers.
  const input = pending[0];
  const synchronous = done || typeof input === "string" || !game.engine.createSolver;
  const queue = synchronous ? pending : null;
  useEffect(() => {
    if (play || locked || !input || missing) return;
    if (queue || !solver.current || typeof input === "string") {
      dispatch({ type: "process" });
      return;
    }
    return solver.current.solve(courseOf(game), golfer.pos, strokeFor(input), (flight) => {
      dispatch({ type: "process", prepared: { game, input, flight } });
    });
  }, [locked, missing, play, input, queue, game, golfer.pos]);

  // Playback completes even if a dialog is opened halfway through. The
  // queue stays frozen until it closes. New inputs never reset this timer.
  useEffect(() => {
    if (!play) return;
    const skip = play.flight.impacts.some((e) => e.kind === "skip");
    const hold = play.flight.sunk
      ? 1120
      : skip || play.flight.lost
        ? 690
        : !play.stroke.power || golfer.scores[game.hole] === limit
          ? 600
          : 170;
    const timer = window.setTimeout(
      () => dispatch({ type: "settle", play }),
      play.flight.duration / speed + hold,
    );
    return () => clearTimeout(timer);
  }, [play, speed, game.hole, golfer.scores, limit]);

  useEffect(() => {
    if (locked || game.complete || play || queued || (!bot && (automatic || !done))) return;
    const timer = window.setTimeout(
      () => {
        dispatch({
          type: "receive",
          input: done ? "clear" : game.engine.botStroke(courseOf(game), golfer.pos, bot),
        });
      },
      done ? 480 : 1080,
    );
    return () => clearTimeout(timer);
  }, [automatic, bot, done, game, golfer.pos, locked, play, queued]);

  const waiting =
    automatic &&
    !bot &&
    !game.complete &&
    !missing &&
    (occupied || board.status === "takeout" || (done && physical));
  const status = board.status === "unknown" && board.unread ? "ready" : board.status;
  const problem =
    automatic &&
    !bot &&
    !game.complete &&
    !missing &&
    status !== "ready" &&
    status !== "takeout"
      ? status
      : null;
  const idle = !paused && !travelling && !bot && !game.complete && !play && !queued;
  const canAdvance = idle && !!game.darts.length && (!automatic || (!physical && !waiting));
  const hit = (input: Stroke) => dispatch({ type: "receive", input });
  const manual = idle && !automatic && !done;
  // Hold the same view through a putt and its celebration while the
  // player collects the darts. An ace should never zoom in on an empty cup.
  const startPos =
    play?.flight.frames[0] ??
    (golfer.sunk && !bot && game.previous ? playerOf(game.previous).pos : golfer.pos);
  const radius = game.engine.puttRadius(course, startPos);
  return {
    game,
    play,
    putt: radius ? { start: startPos, radius } : null,
    speed,
    travelling,
    transition,
    arrive,
    missing,
    waiting,
    problem,
    automatic,
    canAdvance,
    configured: board.mode === "board",
    showGuide: !done && !play && !queued && !waiting && !problem,
    onStroke: manual ? hit : undefined,
    toggleManual: () => {
      if (!automatic) setOccupied(physical);
      setManualOverride(automatic);
    },
    canCorrect: !travelling && !!game.previous && !play && !queued,
    undo: () => dispatch({ type: "undo" }),
    edit: (index: number, stroke: Stroke) => dispatch({ type: "edit", index, stroke }),
    fill: (stroke: Stroke) => dispatch({ type: "fill", stroke }),
    advance: () => dispatch({ type: "receive", input: "clear" }),
  };
}

export type GolfSession<H extends Hole> = ReturnType<typeof useGolfSession<H>>;
