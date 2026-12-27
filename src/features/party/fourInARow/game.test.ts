import { describe, expect, it } from "vitest";
import { makeX01Dart as hit } from "@/lib/x01Match";
import { chooseAim } from "./aim";
import {
  columns,
  correctDart,
  landing,
  markColumn,
  nextTurn,
  previousVisit,
  routes,
  rows,
  startGame,
  targets,
  throwDart,
  total,
  turnOver,
  undo,
  winningLine,
} from "./game";

const play = (...moves: number[]) => moves.reduce(markColumn, startGame());

describe("4-In-A-Row", () => {
  it("uses seven targets over a six-deep board and fills each column from below", () => {
    expect(targets).toEqual([68, 55, 49, 50, 58, 66, 74]);
    const game = play(0, 0, 0, 0, 0, 0);
    expect(game.board.length).toBe(42);
    expect(game.board.filter((_, i) => i % 7 === 0)).toEqual([1, 0, 1, 0, 1, 0]);
    expect(landing(game.board, 0)).toBeNull();
    for (const invalid of [-1, 0, 7, 1.5]) expect(markColumn(game, invalid)).toBe(game);
    expect(markColumn(game, 6).board[41]).toBe(0);
    expect(undo(game).board[0]).toBeNull();
  });

  it("finds all 69 legal lines for either player, including the last disc in the middle", () => {
    let count = 0;
    for (const step of [1, columns, columns + 1, 1 - columns]) {
      for (let start = 0; start < rows * columns; start++) {
        const line = [0, 1, 2, 3].map((n) => start + n * step);
        if (line.some((i) => i < 0 || i >= 42)) continue;
        if (step !== columns && start % columns > 3) continue;
        for (const side of [0, 1] as const) {
          const board = startGame().board.slice();
          line.forEach((i) => (board[i] = side));
          for (const last of line) expect(winningLine(board, last)).toEqual(line);
        }
        count++;
      }
    }
    expect(count).toBe(69);
    const wrapped = startGame().board.slice();
    [26, 27, 28, 29].forEach((i) => (wrapped[i] = 1));
    expect(winningLine(wrapped, 28)).toBeNull();
  });

  it.each([
    { moves: [0, 4, 1, 5, 2, 6, 3], line: [35, 36, 37, 38] },
    { moves: [0, 2, 0, 2, 0, 2, 0], line: [14, 21, 28, 35] },
    { moves: [1, 0, 3, 1, 1, 2, 2, 2, 2, 4, 3, 3, 3, 4, 4, 4, 6, 5, 5], line: [17, 25, 33, 41] },
    { moves: [5, 6, 3, 5, 5, 4, 4, 4, 4, 2, 3, 3, 3, 2, 2, 2, 0, 1, 1], line: [35, 29, 23, 17] },
  ])("locks play on a win along $line and allows undo", ({ moves, line }) => {
    const game = play(...moves);
    expect(game.result).toEqual(line);
    expect(game.current).toBe(0);
    expect(nextTurn(game)).toBe(game);
    expect(throwDart(game, hit(1))).toBe(game);
    expect(markColumn(game, 1)).toBe(game);
    expect(undo(game).result).toBeNull();
    expect(undo(game)).toEqual(play(...moves.slice(0, -1)));
  });

  it("draws only after the last open slot fills without a win", () => {
    const game = play(
      0,
      0,
      0,
      0,
      0,
      0,
      1,
      1,
      1,
      1,
      1,
      1,
      4,
      2,
      2,
      2,
      2,
      2,
      2,
      3,
      3,
      3,
      3,
      3,
      3,
      4,
      4,
      4,
      4,
      4,
      5,
      5,
      5,
      5,
      5,
      6,
      6,
      6,
      6,
      6,
      6,
      5,
    );
    expect(game.result).toEqual([]);
    expect(game.board.includes(null)).toBe(false);
    expect(undo(game).result).toBeNull();
  });

  it("drops on the first exact total, locks until takeout, and never claims a full column", () => {
    const game = [hit(20, 3), hit(8), hit(6)].reduce(throwDart, startGame());
    expect(game.board[35]).toBe(0);
    expect(game.darts).toHaveLength(2);
    expect(total(game)).toBe(68);
    expect(nextTurn(game).current).toBe(1);
    const bull = throwDart(startGame(), hit(50));
    expect(bull.drop).toBe(38);
    expect(throwDart(bull, hit(5))).toBe(bull);
    const full = throwDart(play(3, 3, 3, 3, 3, 3), hit(50));
    expect(full.drop).toBeNull();
    expect(throwDart(full, hit(5)).drop).toBe(36);
  });

  it("accepts misses, impossible finishes and passes without placing a piece", () => {
    const start = startGame();
    const passed = nextTurn(start);
    expect(undo(passed)).toBe(start);
    const tooHigh = [hit(20, 3), hit(20)].reduce(throwDart, start);
    expect(turnOver(tooHigh)).toBe(true);
    expect(tooHigh.drop).toBeNull();
    const misses = [hit(0), hit(0), hit(0)].reduce(throwDart, start);
    expect(turnOver(misses)).toBe(true);
    expect(misses.board).toBe(start.board);
    expect(undo(nextTurn(misses)).darts).toHaveLength(2);
    for (const score of [23, 49, 55, -1, 80, 2.5, NaN])
      expect(throwDart(start, { score, label: "?" })).toBe(start);
  });

  it("replays later hits on correction, including an earlier end or a changed winner", () => {
    const start = play(0, 4, 1, 5, 2, 6);
    const game = [hit(20), hit(10), hit(20)].reduce(throwDart, start);
    expect(game.result).toEqual([35, 36, 37, 38]);
    const changed = correctDart(game, 1, hit(9));
    expect(changed.result).toBeNull();
    expect(changed.board[38]).toBeNull();
    expect(changed.board[30]).toBe(0);
    const early = correctDart(game, 0, hit(50));
    expect(early.result).toEqual(game.result);
    expect(early.darts).toHaveLength(1);
    expect(previousVisit(nextTurn(changed))).toBe(changed);
    expect(previousVisit(throwDart(nextTurn(changed), hit(1)))).toBeNull();
  });

  it("only offers reachable columns, avoiding routes intercepted by other targets", () => {
    for (const preferSingles of [true, false]) {
      for (const game of [
        startGame(),
        throwDart(startGame(), hit(20)),
        throwDart(startGame(), hit(20, 3)),
        play(3, 3, 3, 3, 3, 3),
      ]) {
        const plans = routes(game, preferSingles);
        for (const [target, route] of plans) {
          const end = route.darts.reduce(throwDart, game);
          expect(total(end)).toBe(target);
          expect(targets[end.drop % columns]).toBe(target);
        }
      }
    }
    const lastDart = [hit(20), hit(20)].reduce(throwDart, startGame());
    expect(routes(lastDart).has(74)).toBe(true);
    expect(routes(lastDart).has(66)).toBe(true);
    expect(markColumn(throwDart(startGame(), hit(20, 3)), 3).drop).toBeNull();
  });

  it("Dartbot takes winning moves, blocks threats and always aims at a real bed", () => {
    for (const moves of [
      [0, 6, 1, 6, 2],
      [1, 0, 1, 0, 2, 0],
      [0, 6, 1, 6, 2, 4],
    ]) {
      const game = play(...moves);
      const aim = chooseAim(game);
      expect(aim.column).toBe(moves[0] === 1 ? 0 : 3);
      expect(aim.dart.score).toBeGreaterThan(0);
    }
    expect(chooseAim(play(0, 4, 1, 5, 2, 6, 3))).toBeNull();
  });
});
