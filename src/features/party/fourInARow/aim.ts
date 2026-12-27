import type { DartOption } from "@/lib/trainingCheckout";
import {
  columns,
  landing,
  routes,
  targets,
  winningLine,
  type Board,
  type Game,
  type Side,
} from "./game";

// Rate threats on the slots that can actually be filled. In particular,
// a move can give the opponent access to the winning slot just above it.
function threats(board: Board, side: Side) {
  let count = 0;
  for (let col = 0; col < columns; col++) {
    const cell = landing(board, col);
    if (cell === null) continue;
    const trial = board.slice();
    trial[cell] = side;
    if (winningLine(trial, cell)) count++;
  }
  return count;
}

export function chooseAim(game: Game) {
  const plans = routes(game, true);
  let best = -Infinity;
  let choice: { column: number; dart: DartOption } | null = null;
  targets.forEach((target, column) => {
    const route = plans.get(target);
    if (!route) return;
    const index = landing(game.board, column);
    const trial = game.board.slice();
    trial[index] = game.current;
    const wins = winningLine(trial, index);
    const attacks = threats(trial, game.current);
    const danger = threats(trial, game.current === 0 ? 1 : 0);
    const center = Math.abs(column - 3);
    const value = (wins ? 10000 : 0) - 1000 * danger + 50 * attacks - center * 4 - route.cost;
    if (value > best) {
      best = value;
      choice = { column, dart: route.darts[0] };
    }
  });
  return choice;
}
