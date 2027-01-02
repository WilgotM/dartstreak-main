import { expect, it } from "vitest";
import { start, finishTurn, best, stroke, total, type Stroke } from "./game";
it("scores the target bed, not its numeric points", () => {
  expect(stroke(6, { segment: 3, multiplier: 2 })).toBe(7);
  expect(stroke(6, { segment: 6, multiplier: 1 }, 85)).toBe(3);
  expect(stroke(6, { segment: 6, multiplier: 1 }, 140)).toBe(4);
  expect(stroke(6, { segment: 6, multiplier: 2 })).toBe(2);
  expect(stroke(6, { segment: 6, multiplier: 3 })).toBe(1);
  expect(best([7, 7, 7])).toBe(7);
  expect(best([1, 2, 7])).toBe(1);
  expect(best([4, 4, 4])).toBe(3);
  expect(best([4, 4, 7])).toBe(4);
});
it("requires three darts per visit and finishes at par 72", () => {
  let r = start(1);
  expect(finishTurn(r, [1])).toBe(r);
  for (let i = 1; i <= 18; i++) {
    expect(r.hole).toBe(i);
    r = finishTurn(r, [4, 7, 7]);
  }
  expect(total(r.cards[0])).toBe(72);
  expect(r.winner).toBe(0);
});
it("eliminates trailing players before each sudden death hole", () => {
  let r = start(4, 18);
  function play(...scores: Stroke[]) {
    for (const score of scores) r = finishTurn(r, [score, 7, 7]);
  }
  play(2, 7, 2, 2);
  expect(r.order).toEqual([0, 2, 3]);
  expect(r.hole).toBe(19);
  play(7, 3, 3);
  expect(r.order).toEqual([2, 3]);
  expect(r.hole).toBe(20);
  play(2, 2);
  expect(r.playoff).toBe(true);
});
it("goes straight from a tied front nine to 19", () => {
  let r = start(2, 1, 9);
  for (let i = 0; i < 18; i++) r = finishTurn(r, [4, 4, 4]);
  expect(r.hole).toBe(19);
  r = finishTurn(finishTurn(r, [7, 7, 7]), [1, 7, 7]);
  expect(r.winner).toBe(1);
});
