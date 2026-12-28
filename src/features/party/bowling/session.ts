import type { Shot } from "./lane";
import {
  bowl,
  edit,
  frameOf,
  laneOf,
  makeRoll,
  playerOf,
  rackOf,
  takeout,
  undo,
  visitOver,
  type Game,
  type Roll,
} from "./game";
import { simulate, type Flight } from "./physics";

export type Input = Shot | "clear" | "unread";
export interface Play {
  flight: Flight;
  roll: Roll;
  start: Game;
  replay: boolean;
}
interface Session {
  game: Game;
  play: Play | null;
  last: Play | null;
  revealed: boolean;
  pending: Input[];
  guide?: Shot;
}

type Action =
  | { type: "receive"; input: Input }
  | { type: "process"; prepared?: { game: Game; shot: Shot; flight: Flight; guide: Shot } }
  | { type: "reveal" | "settle"; play: Play }
  | { type: "replay" | "undo" }
  | { type: "fill"; shot: Shot }
  | { type: "edit"; index: number; shot: Shot };

export const session = (game: Game): Session => ({
  game,
  play: null,
  last: null,
  revealed: false,
  pending: [],
});
export const needsEntry = ({ game, pending, play }: Session) =>
  !play && !visitOver(game) && pending[0] === "unread";

// Physical throws, the empty-board marker and unresolved hits stay in order
// even if a player empties the board before the ball reaches the pins.
export function reduceSession(state: Session, action: Action): Session {
  const { game, play, pending, last } = state;
  switch (action.type) {
    case "receive":
      return game.complete ? state : { ...state, pending: [...pending, action.input] };
    case "process": {
      if (play || !pending.length || needsEntry(state)) return state;
      const [input, ...rest] = pending;
      const prepared = action.prepared;
      if (prepared && (game !== prepared.game || input !== prepared.shot)) return state;
      if (input === "clear") {
        const next = takeout(game);
        return {
          ...state,
          game: next,
          guide: next === game ? state.guide : undefined,
          pending: next.complete || playerOf(next).botLevelId ? [] : rest,
        };
      }
      if (visitOver(game) || input === "unread") return { ...state, pending: rest };
      const frame = frameOf(game);
      const flight = prepared?.flight ?? simulate(laneOf(game), input, rackOf(frame));
      const roll = makeRoll(frame, input, flight.after);
      const clip = { flight, roll, start: game, replay: false };
      return {
        game: bowl(game, roll), play: clip, last: clip, pending: rest,
        revealed: false, guide: prepared?.guide,
      };
    }
    case "reveal":
      return play === action.play ? { ...state, revealed: true } : state;
    case "settle":
      return play === action.play ? { ...state, play: null, revealed: false } : state;
    case "replay":
      return !play && last && !pending.length
        ? { ...state, play: { ...last, replay: true }, revealed: false }
        : state;
    case "fill":
      return needsEntry(state)
        ? { ...state, pending: [action.shot, ...pending.slice(1)] }
        : state;
    case "edit":
      return { ...state, guide: undefined, game: edit(game, action.index, action.shot), last: null };
    case "undo":
      return { ...state, guide: undefined, game: undo(game), last: null };
  }
}

export function timing(play: Play, reduced: boolean) {
  const { flight, roll, replay } = play;
  const speed = reduced ? 12 : replay ? 0.67 : 1;
  const reveal = reduced ? 110 : (flight.approach + (flight.line.gutter ? 0 : 490)) / speed;
  const hold = reduced ? 680 : !roll.after ? 870 : 510;
  const duration = Math.max(reveal + hold, flight.duration / speed + hold);
  return { speed, reveal, duration };
}
