import type { BoardDart } from "@/features/scoring/autodarts";
import {
  correctStroke,
  courseOf,
  playStroke,
  playerOf,
  takeout,
  visitOver,
  type Game,
  type Hole,
  type Lie,
} from "./game";
import type { Course, Point } from "./courses";
import { boardStroke, type Flight, type Stroke } from "./physics";

export type Input = Stroke | BoardDart | "unread" | "clear";
export type Play<P extends Point = Point> = { flight: Flight<P>; stroke: Stroke };
export interface Session<H extends Hole = Course> {
  game: Game<H>;
  play: Play<Lie<H>> | null;
  pending: Input[];
}

export function session<H extends Hole>(game: Game<H>): Session<H> {
  return { game, play: null, pending: [] };
}

export type Action<H extends Hole = Course> =
  | { type: "receive"; input: Input }
  | {
      type: "process";
      prepared?: { game: Game<H>; input: Input; flight?: Flight<Lie<H>> };
    }
  | { type: "settle"; play: Play<Lie<H>> }
  | { type: "fill"; stroke: Stroke }
  | { type: "edit"; index: number; stroke: Stroke }
  | { type: "undo" };

export function needsEntry<H extends Hole>({ play, pending, game }: Session<H>) {
  return !play && !visitOver(game) && pending[0] === "unread";
}

export function strokeFor<H extends Hole>(game: Game<H>, input: Stroke | BoardDart) {
  return "score" in input
    ? boardStroke(input, game.engine.bearing(courseOf(game), playerOf(game).pos))
    : input;
}

// Separate the physical event stream from animation time. A player can throw
// the second dart before a long bank shot finishes or empty the board while
// a missing hit is being entered. Only a clear marker can cross a turn.
export function reduceSession<H extends Hole>(
  state: Session<H>,
  action: Action<H>,
): Session<H> {
  const { game, play, pending } = state;
  switch (action.type) {
    case "receive":
      if (game.complete) return state;
      return { ...state, pending: [...pending, action.input] };
    case "process": {
      const { prepared } = action;
      if (prepared && (game !== prepared.game || pending[0] !== prepared.input)) return state;
      if (play || !pending.length || needsEntry(state)) return state;
      if (game.complete) return session(game);
      const [input, ...rest] = pending;
      if (input === "clear") {
        const next = takeout(game);
        // Any physical darts after a handoff to the bot are practice darts.
        return { ...state, game: next, pending: playerOf(next).botLevelId ? [] : rest };
      }
      if (visitOver(game) || input === "unread") return { ...state, pending: rest };
      const stroke = strokeFor(game, input);
      const flight = prepared?.flight ??
        game.engine.simulate(courseOf(game), playerOf(game).pos, stroke);
      return {
        game: playStroke(game, stroke, flight),
        play: { stroke, flight },
        pending: rest,
      };
    }
    case "settle":
      return play === action.play ? { ...state, play: null } : state;
    case "fill":
      return needsEntry(state)
        ? { ...state, pending: [action.stroke, ...pending.slice(1)] }
        : state;
    case "edit":
      return {
        ...state,
        play: null,
        game: correctStroke(game, action.index, action.stroke),
      };
    case "undo":
      return game.previous ? session(game.previous) : state;
  }
}
