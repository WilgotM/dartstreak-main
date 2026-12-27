import {
  correct,
  currentPlayer,
  throwDart,
  takeout,
  undo,
  visitOver,
  type Game,
  type Dart,
  type Hit,
} from "./game";

type Input = Dart | "unread" | "clear";
interface Session {
  game: Game;
  pending: Input[];
  feedback: Hit | null;
}

type Action =
  | { type: "receive"; input: Input }
  | { type: "process" }
  | { type: "play"; dart: Dart }
  | { type: "settle"; hit: Hit }
  | { type: "fill"; dart: Dart }
  | { type: "edit"; index: number; dart: Dart }
  | { type: "undo" };

export const session = (game: Game): Session => ({ game, pending: [], feedback: null });

export function needsEntry({ game, feedback, pending }: Session) {
  return !feedback && !visitOver(game) && pending[0] === "unread";
}

function play(state: Session, dart: Dart): Session {
  const game = throwDart(state.game, dart);
  if (game === state.game) return state;
  return { ...state, game, feedback: game.darts[game.darts.length - 1] };
}

// Detection, corrections and animation run on separate clocks. Keep even
// takeouts in order so a fast second player never inherits the first hit.
export function reduceSession(state: Session, action: Action): Session {
  const { game, pending } = state;
  switch (action.type) {
    case "receive":
      if (game.complete) return state;
      return { ...state, pending: [...pending, action.input] };
    case "process": {
      if (!pending.length || state.feedback || needsEntry(state)) return state;
      const [input, ...rest] = pending;
      if (input === "clear") {
        const next = takeout(game);
        return {
          ...state,
          game: next,
          pending: next.complete || currentPlayer(next).botLevelId ? [] : rest,
        };
      }
      const next = { ...state, pending: rest };
      return input === "unread" || visitOver(game) ? next : play(next, input);
    }
    case "play":
      return play(state, action.dart);
    case "settle":
      return state.feedback === action.hit ? { ...state, feedback: null } : state;
    case "fill":
      return needsEntry(state)
        ? { ...state, pending: [action.dart, ...pending.slice(1)] }
        : state;
    case "edit":
      return { ...state, game: correct(game, action.index, action.dart), feedback: null };
    case "undo":
      return { ...state, game: undo(game), feedback: null };
  }
}
