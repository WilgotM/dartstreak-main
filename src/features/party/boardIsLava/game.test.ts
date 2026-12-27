import { describe, expect, it, vi } from "vitest";
import { DARTBOARD_NUMBERS } from "@/lib/trainingDartbot";
import { makeX01Dart } from "@/lib/x01Match";
import { chooseAim } from "./aim";
import {
  boardDart,
  correct,
  currentPlayer,
  danger,
  editableTurn,
  lavaOrder,
  levels,
  padDart,
  pointDart,
  scoreDart,
  standings,
  startGame,
  takeout,
  target,
  throwDart,
  undo,
  visitOver,
  type Game,
} from "./game";
import { needsEntry, reduceSession, session } from "./session";
import { referenceOrder } from "./testFixtures";

const players = ["Tom", "Ada", "Sam"].map((name) => ({ id: name, name, color: "" }));
const solo = () => startGame(players.slice(0, 1), "novice", referenceOrder);
const visit = (game: Game, ...numbers: number[]) =>
  takeout(numbers.reduce((next, n) => throwDart(next, target(n)), game));

describe("The Board Is Lava", () => {
  it("replays the opening three visits and the last two safe wedges", () => {
    let game = solo();
    expect(danger(game)).toEqual([10, 15, 2]);
    game = visit(game, 20, 20, 20);
    expect(currentPlayer(game).score).toBe(20);
    game = throwDart(game, target(25));
    expect(currentPlayer(game).score).toBe(65);
    game = throwDart(game, target(25, 2));
    expect(currentPlayer(game).score).toBe(110);
    game = visit(game, 19);
    expect(currentPlayer(game).score).toBe(120);
    game = visit(game, 20, 20, 20);
    expect(currentPlayer(game).score).toBe(155);
    game = visit(game, 4, 4, 4);
    expect(currentPlayer(game).score).toBe(205);
    game = visit(game, 17, 17, 17);
    expect(currentPlayer(game).score).toBe(255);
    expect(DARTBOARD_NUMBERS.filter((n) => !danger(game).includes(n))).toEqual([4, 17]);
    const before = currentPlayer(game).score;
    game = throwDart(throwDart(throwDart(game, target(17)), target(17)), target(17, 3));
    expect(game.darts.map((d) => d.points)).toEqual([15, 15, 30]);
    expect(currentPlayer(game).score - before).toBe(60);
    expect(currentPlayer(game).score).toBe(315);
    game = takeout(game);
    expect(danger(game)).toHaveLength(20);
    expect(chooseAim(game, 18).kind).toBe("DB");
    expect(throwDart(game, target(25)).darts[0].points).toBe(115);
    expect(visit(game, 20, 10, 19).complete).toBe(true);
  });

  it("uses the physical neighbours including the 5/20 seam and both rings", () => {
    const lava = [5, 1];
    const hit = (n: number, m: 1 | 2 | 3) => scoreDart(target(n, m), lava, []);
    expect(hit(20, 1).points).toBe(15);
    expect(hit(20, 2).points).toBe(20);
    expect(hit(20, 3).points).toBe(25);
    expect(hit(5, 3).points).toBe(0);
    expect(hit(1, 2).points).toBe(0);
    expect(hit(12, 1).points).toBe(10);
    expect(hit(3, 1).points).toBe(5);
    expect(hit(0, 1).points).toBe(0);
  });

  it("scores physical, manual and simulated darts identically", () => {
    for (const n of DARTBOARD_NUMBERS) {
      for (const m of [1, 2, 3] as const) {
        const d = target(n, m);
        expect(pointDart(d)).toEqual(d);
        expect(padDart(makeX01Dart(n, m))).toEqual(d);
        expect(
          boardDart({
            score: n * m,
            segment: n,
            multiplier: m,
            label: "",
            isDouble: m === 2,
          }),
        ).toEqual(d);
      }
    }
    expect(padDart(makeX01Dart(25))).toEqual(target(25));
    expect(padDart(makeX01Dart(50))).toEqual(target(25, 2));
    expect(padDart(makeX01Dart(0))).toEqual(target(0));
    expect(pointDart({ x: 0, y: 1.01 }).sector).toBe(0);
    expect(pointDart({ x: 0, y: 0 }).sector).toBe(25);
    expect(pointDart({ x: 0.06, y: 0 }).multiplier).toBe(1);
  });

  it("can open anywhere on the ring and never repeats an opening sector back to back", () => {
    for (let i = 0; i < 20; i++) {
      const order = lavaOrder([], () => (i + 0.5) / 20);
      const opening = [0, 1, 2].map((step) => DARTBOARD_NUMBERS[(i + step) % 20]);
      expect(order.slice(0, 3)).toEqual(opening);
      for (let j = 0; j < 15; j++) {
        const next = lavaOrder([order[0]], () => (j + 0.5) / 15);
        expect(next.slice(0, 3).some((n) => opening.includes(n))).toBe(false);
        expect(next).toHaveLength(20);
        expect(new Set(next)).toEqual(new Set(DARTBOARD_NUMBERS));
        for (const n of next.slice(-2)) {
          expect(scoreDart(target(n), next.slice(0, 18), []).near).toBe(2);
        }
      }
    }
  });

  it("keeps all opening sectors distinct across four successive matches", () => {
    for (const roll of [0, 0.1, 0.4, 0.75, 0.999]) {
      const history: number[][] = [];
      for (let i = 0; i < 40; i++) {
        const order = lavaOrder(
          history.map(([start]) => start),
          () => roll,
        );
        const recent = history.slice(0, 3).flat();
        const opening = order.slice(0, 3);
        expect(opening.every((n) => !recent.includes(n))).toBe(true);
        expect(new Set(order)).toEqual(new Set(DARTBOARD_NUMBERS));
        history.unshift(opening);
      }
    }
  });

  it("shuffles the later rounds independently of the opening and keeps the draw on undo", () => {
    const orders = [0, 0.25, 0.6, 0.999].map((roll) =>
      lavaOrder([], vi.fn(() => roll).mockReturnValueOnce(0.5)),
    );
    const layout = (order: number[], count: number) => order.slice(0, count).sort().join();
    expect(new Set(orders.map((order) => layout(order, 3))).size).toBe(1);
    for (const count of [6, 9, 12, 15, 18]) {
      expect(new Set(orders.map((order) => layout(order, count))).size).toBeGreaterThan(1);
    }

    let game = startGame(players.slice(0, 2), "novice", orders[0]);
    for (const count of [3, 6, 9, 12, 15, 18, 20]) {
      const lava = orders[0].slice(0, count);
      expect(danger(game)).toEqual(lava);
      game = visit(game, 25);
      expect(danger(game)).toEqual(lava);
      game = visit(game, 25);
      expect(danger(undo(game))).toEqual(lava);
      expect(danger(correct(game, 0, target(25, 2)))).toEqual(danger(game));
    }
  });

  it("uses measured board coordinates, but never overrides the detected bed at a wire", () => {
    const detected = {
      score: 20,
      segment: 20,
      multiplier: 1 as const,
      label: "S20",
      isDouble: false,
      point: { x: 101, y: 38, distance: 127 },
    };
    expect(boardDart(detected)).toEqual({ sector: 20, multiplier: 1, x: 1 / 83, y: -62 / 83 });
    expect(boardDart({ ...detected, point: { x: 100, y: 100, distance: 0 } })).toEqual(
      target(20),
    );
    expect(boardDart({ ...detected, score: 0, segment: null })).toEqual(target(0));
  });

  it("keeps the bull open indefinitely, including a mixed inner and outer bull hat trick", () => {
    let game = solo();
    for (let i = 0; i < 8; i++) game = visit(game, 25);
    expect(danger(game)).toHaveLength(20);
    game = throwDart(throwDart(throwDart(game, target(25)), target(25, 2)), target(25));
    expect(game.darts.map((d) => d.points)).toEqual([115, 115, 120]);
    expect(currentPlayer(game)).toMatchObject({ bulls: 11, thrown: 11, lives: 3 });
    game = correct(game, 1, target(20));
    expect(game.darts.map((d) => d.points)).toEqual([115, 0, 115]);
    expect(currentPlayer(game)).toMatchObject({ bulls: 10, thrown: 11, lives: 2 });
  });

  it("removes one life per miss or lava hit, stops on zero, waits for takeout", () => {
    for (const level of ["novice", "intermediate", "expert"] as const) {
      let game = startGame([players[0]], level, referenceOrder);
      for (let i = 0; i < levels[level]; i++) {
        expect(visitOver(game)).toBe(false);
        game = throwDart(game, target(i % 2 ? 0 : 10));
      }
      expect(visitOver(game)).toBe(true);
      expect(game.complete).toBe(false);
      expect(throwDart(game, target(20))).toBe(game);
      expect(takeout(game).complete).toBe(true);
      expect(correct(takeout(game), 0, target(20)).complete).toBe(false);
    }
  });

  it("shares the same board for a round, skips eliminated players and allows a comeback", () => {
    let game = startGame(players, "expert", referenceOrder);
    expect(takeout(game)).toBe(game);
    game = visit(game, 25, 25, 10);
    expect(game.current).toBe(1);
    expect(game.round).toBe(1);
    game = visit(game, 10);
    game = visit(game, 20, 20, 20);
    expect(game.current).toBe(2);
    expect(game.round).toBe(2);
    expect(game.complete).toBe(false);
    game = visit(game, 25);
    expect(game.complete).toBe(true);
    expect(standings(game)[0].player.name).toBe("Sam");
    expect(undo(game).round).toBe(2);
    expect(currentPlayer(undo(game)).score).toBe(20);
  });

  it("shares a win and never carries an excess dart into the next visit", () => {
    const game = startGame(players.slice(0, 2), "expert", referenceOrder);
    const end = visit(visit(game, 20, 10, 7), 12, 2);
    expect(end.complete).toBe(true);
    expect(standings(end).map(({ rank }) => rank)).toEqual([1, 1]);
    expect(end.players.map((p) => p.thrown)).toEqual([2, 2]);
  });

  it("replays corrections against the previous board, including lost bonuses and lives", () => {
    const game = visit(solo(), 20, 20, 20);
    const fixed = correct(game, 1, target(10));
    expect(currentPlayer(fixed)).toMatchObject({ score: 10, lives: 2, thrown: 3 });
    expect(fixed.round).toBe(2);
    expect(correct(fixed, 1, target(20))).toEqual(game);
    expect(undo(fixed)).toEqual(throwDart(throwDart(solo(), target(20)), target(10)));
    expect(editableTurn(throwDart(fixed, target(6)))?.round).toBe(2);
    const lastLife = visit(startGame([players[0]], "expert", referenceOrder), 20, 20, 20);
    expect(correct(lastLife, 0, target(10)).players[0].thrown).toBe(1);
  });

  it("keeps a missing hit, a takeout and the next throw in order", () => {
    let state = session(startGame(players, "novice", referenceOrder));
    for (const input of ["unread", target(20), target(20), "clear", target(25)] as const)
      state = reduceSession(state, { type: "receive", input });
    expect(needsEntry(state)).toBe(true);
    expect(reduceSession(state, { type: "process" })).toBe(state);
    state = reduceSession(state, { type: "fill", dart: target(20) });
    for (let i = 0; i < 5; i++) {
      state = reduceSession(state, { type: "process" });
      if (state.feedback) state = reduceSession(state, { type: "settle", hit: state.feedback });
    }
    expect(state.game.players.map((p) => p.score)).toEqual([20, 30, 0]);
    expect(state.pending).toEqual([]);
  });
});
