import {
  active,
  correct,
  fire,
  takeout,
  turnOver,
  winner,
  type Battle,
  type Strike,
} from "./game";
import type { Dart } from "./fleet";

export type Input = Dart | "unread" | "clear";
export type Session = { game: Battle; pending: Input[]; effect: Strike | null };
type Action =
  | { type: "receive"; input: Input }
  | { type: "process" }
  | { type: "finish"; effect: Strike }
  | { type: "fill"; dart: Dart }
  | { type: "correct"; index: number; dart: Dart; removed: boolean }
  | { type: "undo" };

export const init = (game: Battle): Session => ({ game, pending: [], effect: null });
export const needsEntry = ({ game, pending, effect }: Session) =>
  !effect && !turnOver(game) && pending[0] === "unread";

// Physical detection doesn't wait for an explosion, a correction or the
// next player's turn. Keep the boundaries between visits in the same queue.
export function reduce(state: Session, action: Action): Session {
  const { game, effect, pending } = state;
  switch (action.type) {
    case "receive":
      return winner(game) ? state : { ...state, pending: [...pending, action.input] };
    case "process": {
      if (effect || !pending.length || needsEntry(state)) return state;
      const [input, ...rest] = pending;
      if (input === "clear") {
        const next = takeout(game);
        return { ...state, game: next, pending: active(next).botLevelId ? [] : rest };
      }
      if (input === "unread" || turnOver(game)) return { ...state, pending: rest };
      const next = fire(game, input);
      return { game: next, effect: next.darts.at(-1), pending: winner(next) ? [] : rest };
    }
    case "finish":
      return effect === action.effect ? { ...state, effect: null } : state;
    case "fill":
      return needsEntry(state)
        ? { ...state, pending: [action.dart, ...pending.slice(1)] }
        : state;
    case "correct": {
      const edited = correct(game, action.index, action.dart);
      // A winning visit stops consuming the queue. If correcting it reopens
      // the game after removal, that physical handoff still counts.
      const next = action.removed ? takeout(edited) : edited;
      return {
        ...state,
        game: next,
        pending: winner(next) || active(next).botLevelId ? [] : pending,
      };
    }
    case "undo":
      // Don't reassign a queued visit to the previous player when rewinding.
      return !effect && !pending.length && game.previous ? init(game.previous) : state;
  }
}
