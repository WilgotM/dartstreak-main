import { useEffect, useRef, useState } from "react";
import { setManualOverride, useBoard, useBoardState } from "@/features/scoring/useBoard";
import { DARTBOT_THROW_INTERVAL_MS, DARTBOT_TURN_PAUSE_MS } from "@/lib/dartbotTiming";
import { dartbotTurnForm, getDartbotLevel, simulateDartbotThrow } from "@/lib/trainingDartbot";
import useMatchScreen from "../useMatchScreen";
import type { PartyPlayer } from "../usePartyPlayers";
import { chooseAim } from "./aim";
import {
  correctDart,
  markColumn,
  nextTurn,
  previousVisit,
  routes,
  startGame,
  targets,
  throwDart,
  turnOver,
  undo,
  type Dart,
  type Game,
  type Side,
} from "./game";

type Input = Dart | "unread" | "clear";
interface Session {
  game: Game;
  pending: Input[];
}

// Replay detections and takeouts in order, even if the next player threw
// while an earlier dart was being corrected. Only takeouts change players.
function replay(game: Game, inputs: Input[], players: PartyPlayer[]): Session {
  for (const [index, input] of inputs.entries()) {
    if (game.result || players[game.current].botLevelId) break;
    if (input === "clear") {
      if (game.darts.length) game = nextTurn(game);
    } else if (!turnOver(game)) {
      if (input === "unread") return { game, pending: inputs.slice(index) };
      game = throwDart(game, input);
    }
  }
  return { game, pending: [] };
}

function beforeLastThrow(game: Game, players: PartyPlayer[]) {
  // Undo the reply together with the last human throw, otherwise the bot
  // would simply replay its own turn without letting the player make a change.
  let visit = game;
  if (!visit.darts.length && !players[visit.current].botLevelId && previousVisit(visit))
    visit = previousVisit(visit);
  while (visit && players[visit.current].botLevelId) visit = visit.previous;
  if (!visit || (visit === game && !visit.previous)) return null;
  if (visit !== game && !visit.darts.length && visit.drop === null) return visit;
  return undo(visit);
}

export default function useGame(
  players: PartyPlayer[],
  starter: Side,
  demo: boolean,
  locked: boolean,
) {
  const [{ game, pending }, setSession] = useState<Session>(() => ({
    game: startGame(starter),
    pending: [],
  }));
  const bot = players[game.current].botLevelId;
  const done = turnOver(game);
  const missing = !done && pending[0] === "unread";
  useMatchScreen(!game.result);

  const board = useBoardState();
  const physical = board.darts.length > 0 || board.unread;
  const [occupied, setOccupied] = useState(physical);
  const receive = (input: Input) =>
    setSession((state) => {
      const queue = [...state.pending, input];
      return locked ? { ...state, pending: queue } : replay(state.game, queue, players);
    });
  const { automatic: connected } = useBoard({
    active: !demo,
    enabled: !bot && !game.result && !occupied,
    onDart: receive,
    onUnread: () => receive("unread"),
    onClear: () => {
      setOccupied(false);
      if (!bot && !occupied && !game.result) receive("clear");
    },
  });
  const automatic = connected && !demo;

  useEffect(() => {
    if (!physical) setOccupied(false);
    else if (!automatic || bot) setOccupied(true);
  }, [automatic, bot, physical]);

  useEffect(() => {
    if (!locked && pending.length && !missing) setSession(replay(game, pending, players));
  }, [game, locked, missing, pending, players]);

  const form = useRef(1);
  useEffect(() => {
    if (locked || game.result || pending.length || (!bot && (automatic || !done))) return;
    const timeout = window.setTimeout(
      () => {
        if (done) {
          setSession({ game: nextTurn(game), pending: [] });
          return;
        }
        if (!game.darts.length) form.current = dartbotTurnForm();
        const aim = chooseAim(game);
        const dart = simulateDartbotThrow(
          getDartbotLevel(bot),
          aim.dart,
          Math.random,
          form.current,
        );
        setSession({ game: throwDart(game, dart), pending: [] });
      },
      done ? (bot ? DARTBOT_TURN_PAUSE_MS : 950) : DARTBOT_THROW_INTERVAL_MS,
    );
    return () => clearTimeout(timeout);
  }, [game, pending, bot, done, locked, automatic]);

  const human = !bot && !game.result;
  const waiting =
    automatic &&
    human &&
    !missing &&
    (occupied || board.status === "takeout" || (done && physical));
  const status = board.status === "unknown" && board.unread ? "ready" : board.status;
  const problem =
    automatic && human && !missing && status !== "ready" && status !== "takeout" ? status : null;
  const manual = human && !automatic && !demo && !done && !pending.length;
  const previous = previousVisit(game);
  const prior = previous && !players[previous.current].botLevelId ? previous : null;
  const undoTo = beforeLastThrow(game, players);
  const replace = (next: Game) => setSession({ game: next, pending: [] });

  return {
    game,
    done,
    bot,
    automatic,
    manual,
    waiting,
    missing,
    problem,
    prior,
    configured: board.mode === "board",
    canUndo: !!undoTo && !pending.length,
    canPass: manual || (automatic && human && done && !waiting && !pending.length),
    toggleManual: () => {
      if (!automatic) setOccupied(physical);
      setManualOverride(automatic);
    },
    mark: (column: number) => {
      if (manual) replace(markColumn(game, column));
    },
    pass: () => replace(nextTurn(game)),
    undo: () => {
      if (undoTo) setSession(replay(undoTo, pending, players));
    },
    record: (index: number, dart: Dart, previousTurn = false) => {
      const visit = previousTurn ? prior : game;
      if (index < visit.darts.length) {
        const corrected = correctDart(visit, index, dart);
        setSession(replay(previousTurn ? nextTurn(corrected) : corrected, pending, players));
        return false;
      } else {
        const next = throwDart(game, dart);
        setSession(replay(next, missing ? pending.slice(1) : pending, players));
        return manual && !turnOver(next);
      }
    },
    tryDart: (column?: number) => {
      if (!demo || !human || done || locked) return;
      const aim =
        column === undefined
          ? chooseAim(game)?.dart
          : routes(game, true).get(targets[column])?.darts[0];
      if (aim) replace(throwDart(game, simulateDartbotThrow(getDartbotLevel(18), aim)));
    },
  };
}
