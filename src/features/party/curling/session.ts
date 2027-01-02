import type { Shot } from "../dartPosition";
import { current, playerOf, takeout, type Game } from "./game";
import { slide, type Flight } from "./physics";

export type Input = Shot | "clear" | "unread";
export interface Play {
  before: Game;
  after: Game;
  shot: Shot;
  flight: Flight;
  replay: boolean;
}
interface Session {
  game: Game;
  pending: Input[];
  play: Play | null;
  last: Play | null;
  revealed: boolean;
}
export function session(game: Game): Session {
  return { game, pending: [], play: null, last: null, revealed: false };
}

type Action =
  | { type: "receive"; input: Input; immediate?: boolean }
  | { type: "process" | "undo" | "replay" }
  | { type: "fill"; shot: Shot }
  | { type: "reveal" | "settle"; play: Play };

export const needsEntry = ({ play, pending, game }: Session) =>
  !play && game.count < 3 && pending[0] === "unread";

export function reduceSession(state: Session, action: Action): Session {
  const { game, pending, play, last } = state;
  switch (action.type) {
    case "receive": {
      if (game.complete) return state;
      const queued = { ...state, pending: [...pending, action.input] };
      return action.immediate && !play && !pending.length
        ? reduceSession(queued, { type: "process" }) : queued;
    }
    case "fill":
      return needsEntry(state) ? { ...state, pending: [action.shot, ...pending.slice(1)] } : state;
    case "process": {
      if (play || !pending.length || needsEntry(state)) return state;
      const [input, ...rest] = pending;
      if (input === "clear") {
        const next = takeout(game);
        return { ...state, game: next, pending: next.complete || playerOf(next).botLevelId ? [] : rest };
      }
      if (game.count === 3 || input === "unread") return { ...state, pending: rest };
      const flight = slide(game.stones, current(game), input);
      const after = { ...game, count: game.count + 1, stones: flight.stones };
      const clip = { before: game, after, shot: input, flight, replay: false };
      return { game: after, pending: rest, last: clip, play: clip, revealed: false };
    }
    case "reveal":
      return action.play === play ? { ...state, revealed: true } : state;
    case "settle":
      return action.play === play ? { ...state, play: null, revealed: false } : state;
    case "replay":
      return !play && !pending.length && last?.flight.duration
        ? { ...state, play: { ...last, replay: true }, revealed: false } : state;
    case "undo":
      return !play && !pending.length && last && !playerOf(last.before).botLevelId
        ? session(last.before) : state;
  }
}

export function timing(play: Play, reduced: boolean) {
  const speed = play.replay ? 0.68 : 1;
  // Let the hit marker appear and the camera settle behind the stone before release.
  const windup = reduced || !play.flight.duration ? 0 : 160;
  const reveal = reduced ? 80 : windup + (play.flight.duration * 1000) / speed;
  return { speed, windup, reveal, duration: reveal + (play.flight.duration ? 750 : 1150) };
}
