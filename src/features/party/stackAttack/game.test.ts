import { it, expect } from "vitest";
import { start, place, advance, floors } from "./game";
const triple = { segment: 20, score: 60, label: "T20" };
it("counts rings, both bull formats and the shared bonus", () => {
  expect(floors(triple, 20)).toBe(5);
  expect(floors(triple, 3)).toBe(3);
  expect(floors({ score: 50, segment: null, label: "BULL" }, 20)).toBe(5);
  expect(floors({ score: 25, segment: 25, label: "25" }, 20)).toBe(4);
});
it("keeps the ground intact and allows early takeout", () => {
  const g = start(2, 3);
  expect(advance(g)).toBe(g);
  const next = advance(place(g, { score: 0, segment: null, label: "MISS" }));
  expect(next.heights).toEqual([0, 0]);
  expect(next.visit).toBe(1);
  expect(new Set(g.targets).size).toBe(3);
});
it("caps queued darts and finishes once all players have thrown", () => {
  let g = start(8, 5);
  for (let i = 0; i < 40; i++) {
    g = place(place(place(g, triple), triple), triple);
    expect(place(g, triple)).toBe(g);
    g = advance(g);
  }
  expect(g.finished).toBe(true);
  expect(new Set(g.heights).size).toBe(1);
  expect(place(g, triple)).toBe(g);
  expect(advance(g)).toBe(g);
});
