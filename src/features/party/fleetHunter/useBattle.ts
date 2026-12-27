import { isTV } from "@/tv";
import { useEffect, useReducer, useState } from "react";
import { useBoard, useBoardState, setManualOverride } from "@/features/scoring/useBoard";
import useMatchScreen from "../useMatchScreen";
import type { PartyPlayer } from "../usePartyPlayers";
import { afloat, fromBoard, type Dart, type Options } from "./fleet";
import { active, startBattle, turnOver, winner } from "./game";
import { botDart } from "./bot";
import { init, reduce, needsEntry, type Input } from "./session";

export default function useBattle(
  players: PartyPlayer[],
  options: Options,
  seed: number,
  paused: boolean,
) {
  const [state, dispatch] = useReducer(reduce, null, () =>
    init(startBattle(players, options, seed)),
  );
  const { game, pending, effect } = state;
  const queued = pending.length > 0;
  const missing = needsEntry(state);
  const bot = !!active(game).botLevelId;
  const done = turnOver(game);
  const won = winner(game);
  useMatchScreen(!won);
  const board = useBoardState();
  const physical = board.darts.length > 0 || board.unread;
  const [occupied, setOccupied] = useState(physical);
  const receive = (input: Input) => dispatch({ type: "receive", input });
  const { automatic } = useBoard({
    enabled: !won && !bot && !occupied,
    onDart: (dart) => receive(fromBoard(dart)),
    onUnread: () => receive("unread"),
    onClear: () => {
      setOccupied(false);
      if (!occupied && !bot && !won && (queued || game.darts.length)) receive("clear");
    },
  });

  // A dart already in the board when play starts, a practice throw while
  // Dartbot plays, or one thrown in manual mode cannot score for a human.
  useEffect(() => {
    if (!physical) setOccupied(false);
    else if (!automatic || bot) setOccupied(true);
  }, [automatic, physical, bot]);

  useEffect(() => {
    if (!paused && !effect && !missing && pending.length) dispatch({ type: "process" });
  }, [paused, effect, missing, pending]);
  useEffect(() => {
    if (!effect) return;
    const ms = effect.eliminated
      ? 1400
      : effect.ship
        ? !afloat(effect.ship)
          ? 1150
          : 800
        : 510;
    const timer = window.setTimeout(() => dispatch({ type: "finish", effect }), ms);
    return () => clearTimeout(timer);
  }, [effect]);

  useEffect(() => {
    if (paused || effect || queued || won || (!bot && (automatic || !done))) return;
    const timer = window.setTimeout(
      () =>
        dispatch({
          type: "receive",
          input: done ? "clear" : botDart(game),
        }),
      done ? 460 : 1180,
    );
    return () => clearTimeout(timer);
  }, [paused, effect, queued, won, bot, automatic, done, game]);

  const live = automatic && !bot && !won && !missing;
  // A single snapshot can announce takeout alongside three throws. Wait
  // for the whole queue before asking for removal or sounding its cue.
  const waiting =
    live && !queued && (occupied || board.status === "takeout" || (done && physical));
  const status = board.status === "unknown" && board.unread ? "ready" : board.status;
  const problem = live && status !== "ready" && status !== "takeout" ? status : null;
  const idle = !won && !bot && !queued && !effect && !paused;
  const manual = idle && !automatic && !done;
  const canPass =
    idle && !!game.darts.length && (!automatic || (!physical && !waiting && !problem));
  const canCorrect = !isTV && !!game.previous && !effect && !queued;
  return {
    game,
    effect,
    won,
    automatic,
    waiting,
    problem,
    missing,
    bot,
    manual,
    canPass,
    canCorrect,
    configured: board.mode === "board",
    toggleManual: () => {
      if (!automatic) setOccupied(physical);
      setManualOverride(automatic);
    },
    throwDart: (dart: Dart) => {
      if (manual) receive(dart);
    },
    pass: () => receive("clear"),
    undo: () => dispatch({ type: "undo" }),
    fill: (dart: Dart) => dispatch({ type: "fill", dart }),
    edit: (index: number, dart: Dart) =>
      dispatch({ type: "correct", index, dart, removed: !!won && automatic && !physical }),
  };
}
