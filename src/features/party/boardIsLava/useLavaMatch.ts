import { useEffect, useReducer, useState } from "react";
import { setManualOverride, useBoard, useBoardState } from "@/features/scoring/useBoard";
import useMatchScreen from "../useMatchScreen";
import type { PartyPlayer } from "../usePartyPlayers";
import { botDart } from "./aim";
import {
  boardDart,
  currentPlayer,
  editableTurn,
  startGame,
  visitOver,
  type Dart,
  type Level,
} from "./game";
import { needsEntry, reduceSession, session } from "./session";

export default function useLavaMatch(
  players: PartyPlayer[],
  level: Level,
  order: number[],
  paused: boolean,
) {
  const [state, dispatch] = useReducer(reduceSession, null, () =>
    session(startGame(players, level, order)),
  );
  const { game, feedback, pending } = state;
  const bot = currentPlayer(game).botLevelId;
  const done = visitOver(game);
  const missing = needsEntry(state);
  const queued = pending.length > 0;
  useMatchScreen(!game.complete);

  const board = useBoardState();
  const physical = board.darts.length > 0 || board.unread;
  const [occupied, setOccupied] = useState(physical);
  const { automatic } = useBoard({
    enabled: !bot && !game.complete && !occupied,
    onDart: (dart) => dispatch({ type: "receive", input: boardDart(dart) }),
    onUnread: () => dispatch({ type: "receive", input: "unread" }),
    onClear: () => {
      setOccupied(false);
      if (!bot && !occupied && (game.darts.length || queued))
        dispatch({ type: "receive", input: "clear" });
    },
  });

  // Darts already in the board at launch or thrown during a bot's turn
  // are not part of the next human visit.
  useEffect(() => {
    if (!physical) setOccupied(false);
    else if (!automatic || bot || game.complete) setOccupied(true);
  }, [automatic, bot, game.complete, physical]);

  useEffect(() => {
    if (!paused && !feedback && queued && !missing) dispatch({ type: "process" });
  }, [paused, feedback, pending, queued, missing]);

  useEffect(() => {
    if (!feedback) return;
    const id = window.setTimeout(
      () => dispatch({ type: "settle", hit: feedback }),
      done ? 1180 : feedback.points ? 790 : 940,
    );
    return () => clearTimeout(id);
  }, [feedback, done]);

  useEffect(() => {
    if (paused || game.complete || queued || feedback || (!bot && (automatic || !done))) return;
    const id = window.setTimeout(
      () => {
        if (done) dispatch({ type: "receive", input: "clear" });
        else dispatch({ type: "play", dart: botDart(game) });
      },
      done ? 420 : game.darts.length ? 360 : 1450,
    );
    return () => clearTimeout(id);
  }, [paused, game, queued, feedback, bot, automatic, done]);

  const live = automatic && !bot && !game.complete && !missing;
  const waiting = live && (occupied || board.status === "takeout" || (done && physical));
  const status = board.status === "unknown" && board.unread ? "ready" : board.status;
  const problem = live && status !== "ready" && status !== "takeout" ? status : null;
  const idle = !bot && !game.complete && !queued;
  return {
    game,
    feedback,
    waiting,
    missing,
    automatic,
    problem,
    manual: idle && !paused && !automatic && !done,
    canAdvance: idle && !!game.darts.length && (!automatic || (!physical && !waiting)),
    canEdit: !!editableTurn(game) && !queued,
    configured: board.mode === "board",
    toggleManual: () => {
      if (!automatic) setOccupied(physical);
      setManualOverride(automatic);
    },
    play: (dart: Dart) => dispatch({ type: "play", dart }),
    fill: (dart: Dart) => dispatch({ type: "fill", dart }),
    edit: (index: number, dart: Dart) => dispatch({ type: "edit", index, dart }),
    undo: () => dispatch({ type: "undo" }),
    advance: () => dispatch({ type: "receive", input: "clear" }),
  };
}
