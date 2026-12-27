import { DART_OPTIONS, type DartOption } from "@/lib/trainingCheckout";

export const targets = [68, 55, 49, 50, 58, 66, 74] as const;
export const columns = targets.length;
export const rows = 6;
export const dropTime = (index: number) =>
  Math.round(220 + 16 * Math.sqrt(60 + Math.floor(index / columns) * 85.5));
export type Side = 0 | 1;
export type Board = readonly (Side | null)[];
export type Dart = Pick<DartOption, "score" | "label">;
export interface Game {
  board: Board;
  current: Side;
  darts: Dart[];
  drop: number | null;
  // null while playing, an empty line for a draw, or the winning cells.
  result: number[] | null;
  previous: Game | null;
}

export function startGame(starter: Side = 0): Game {
  return {
    board: Array(columns * rows).fill(null),
    current: starter,
    darts: [],
    drop: null,
    result: null,
    previous: null,
  };
}

export function landing(board: Board, column: number) {
  if (!Number.isInteger(column) || column < 0 || column >= columns) return null;
  for (let index = column + columns * (rows - 1); index >= 0; index -= columns) {
    if (board[index] === null) return index;
  }
  return null;
}

export function winningLine(board: Board, index: number) {
  const side = board[index];
  if (side == null) return null;
  for (const [dx, dy] of [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1],
  ]) {
    const line = [index];
    for (const direction of [-1, 1]) {
      let x = index % columns;
      let y = Math.floor(index / columns);
      for (;;) {
        x += dx * direction;
        y += dy * direction;
        if (x < 0 || x >= columns || y < 0 || y >= rows) break;
        const cell = y * columns + x;
        if (board[cell] !== side) break;
        if (direction === -1) line.unshift(cell);
        else line.push(cell);
      }
    }
    if (line.length >= 4) return line;
  }
  return null;
}

export const total = (game: Game) => game.darts.reduce((sum, dart) => sum + dart.score, 0);

// For each possible score only the easiest bed matters for straight scoring.
const options = new Map<number, DartOption>();
for (const dart of DART_OPTIONS) {
  if (!options.has(dart.score) || options.get(dart.score).easeWeight > dart.easeWeight)
    options.set(dart.score, dart);
}

interface Route {
  cost: number;
  darts: DartOption[];
}

// Keep the best route to each running total. An open target ends the visit
// immediately, so no suggested route can pass through a different open column.
export function routes(game: Game, preferSingles = false) {
  const hits = new Map<number, Route>();
  if (game.drop !== null || game.result) return hits;
  const open: number[] = targets.flatMap((score, column) =>
    game.board[column] === null ? [score] : [],
  );
  const max = Math.max(...open);
  let live = new Map<number, Route>([[total(game), { cost: 0, darts: [] }]]);
  for (let i = game.darts.length; i < 3 && live.size; i++) {
    const next = new Map<number, Route>();
    for (const [sum, route] of live) {
      for (const dart of options.values()) {
        const score = sum + dart.score;
        if (score > max) continue;
        const dest = open.includes(score) ? hits : next;
        const cost = route.cost + dart.easeWeight + (preferSingles ? 0 : 20);
        if (!dest.has(score) || dest.get(score).cost > cost)
          dest.set(score, { cost, darts: [...route.darts, dart] });
      }
    }
    live = next;
  }
  return hits;
}

export function turnOver(game: Game) {
  return (
    game.drop !== null || game.darts.length === 3 || (game.darts.length > 0 && !routes(game).size)
  );
}

function drop(game: Game, index: number, darts: Dart[]): Game {
  const board = game.board.slice();
  board[index] = game.current;
  const result = winningLine(board, index) ?? (board.includes(null) ? null : []);
  return { ...game, board, darts, drop: index, result, previous: game };
}

export function throwDart(game: Game, dart: Dart): Game {
  if (turnOver(game) || (dart.score !== 0 && !options.has(dart.score))) return game;
  const darts = [...game.darts, dart];
  const column = targets.findIndex((target) => target === total(game) + dart.score);
  const index = landing(game.board, column);
  return index === null ? { ...game, darts, previous: game } : drop(game, index, darts);
}

export function nextTurn(game: Game): Game {
  if (game.result) return game;
  return { ...game, current: game.current === 0 ? 1 : 0, darts: [], drop: null, previous: game };
}

// A tap records the target itself, without inventing a sequence of dart hits.
export function markColumn(game: Game, column: number) {
  const index = landing(game.board, column);
  if (index === null || !routes(game).has(targets[column])) return game;
  return nextTurn(drop(game, index, game.darts));
}

export function previousVisit(game: Game) {
  return game.previous?.current !== game.current ? game.previous : null;
}

export function correctDart(game: Game, index: number, dart: Dart) {
  if (!game.darts[index]) return game;
  // Rebuild from just before the edited dart. A new earlier hit discards
  // the rest of that visit, including any old drop and winning line.
  let start = game;
  while (start.darts.length > index) start = start.previous;
  return game.darts.slice(index + 1).reduce(throwDart, throwDart(start, dart));
}

export function undo(game: Game) {
  const visit = previousVisit(game);
  // A handoff is not a dart. A passed turn with no score is one undoable move.
  if (visit) return visit.drop !== null || visit.darts.length ? visit.previous : visit;
  return game.previous ?? game;
}
