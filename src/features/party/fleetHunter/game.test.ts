import { describe, expect, it } from "vitest";
import { getDartbotLevel } from "@/lib/trainingDartbot";
import { botDart } from "./bot";
import {
  colours,
  deploy,
  distance,
  extent,
  fromBoard,
  hulls,
  levels,
  miss,
  onDeck,
  origin,
  radius,
  shot,
  sizes,
  target,
  type Class,
  type Ship,
} from "./fleet";
import {
  active,
  correct,
  editableVisit,
  fire,
  lastShot,
  standings,
  startBattle,
  takeout,
  turnOver,
  winner,
  type Battle,
} from "./game";

function setup(count = 2) {
  return startBattle(
    colours
      .slice(0, count)
      .map((color, id) => ({ color, id: String(id), name: "Captain " + id })),
    { level: "hard", size: 3 },
    935,
  );
}
function shoot(game: Battle, owner: number, kind: Class) {
  const ship = game.ships.find((s) => s.owner === owner && s.kind === kind);
  return fire(game, shot(ship));
}

describe("Fleet Hunter radar", () => {
  it("deploys equal, separated, randomly oriented fleets within the scoring surface", () => {
    for (const count of [1, 2, 5, 8])
      for (const size of sizes) {
        const ships = deploy(count, size, 5781);
        expect(ships).toEqual(deploy(count, size, 5781));
        expect(ships).not.toEqual(deploy(count, size, 5782));
        for (let i = 0; i < count; i++) {
          const kinds = ships.filter((s) => s.owner === i).map((s) => s.kind);
          expect(kinds).toHaveLength(size);
          expect(new Set(kinds).size).toBe(3);
        }
        for (const s of ships) {
          expect(distance(s, origin) + extent[s.kind]).toBeLessThan(radius);
          for (const [x, y] of hulls[s.kind]) {
            const point = {
              x: s.x + x * Math.cos(s.angle) - y * Math.sin(s.angle),
              y: s.y + x * Math.sin(s.angle) + y * Math.cos(s.angle),
            };
            expect(
              ships.filter((other) => onDeck(other, point)).map((other) => other.id),
            ).toEqual([s.id]);
          }
        }
      }
  });
  it("uses the hull on hard, adds progressively larger rings and always prefers a direct hit", () => {
    const ship: Ship = { id: 1, owner: 0, x: 0, y: 0, kind: 3, angle: Math.PI / 2, damage: 0 };
    const byLevel = (x: number, y: number) =>
      levels.map((level) => !!target([ship], level, { x, y }));
    expect(byLevel(20, 0)).toEqual([true, false, false]);
    expect(byLevel(10, 0)).toEqual([true, true, false]);
    expect(byLevel(24, 0)).toEqual([false, false, false]);
    expect(byLevel(0, 23.9)).toEqual([true, true, true]);
    const other: Ship = { ...ship, kind: 1, id: 2, x: 14, y: 20 };
    expect(target([ship, other], "easy", { x: 1, y: 20 })).toBe(ship);
    expect(target([ship, other], "easy", { x: 6.5, y: 20 })).toBe(other);
    expect(target([{ ...other, damage: 1 }, ship], "easy", other)).toBeUndefined();
  });
  it("keeps the physical point within a segment and provides a visible fallback for segment-only data", () => {
    const dart = {
      score: 60,
      label: "T20",
      isDouble: false,
      segment: 20,
      multiplier: 3 as const,
    };
    const placed = fromBoard({ ...dart, point: { x: 105, y: 50, distance: 103 } });
    expect(placed.point.x).toBeCloseTo((5 * 170) / 83);
    expect(placed.point.y).toBeCloseTo((-50 * 170) / 83);
    expect(placed.approximate).toBeUndefined();
    expect(fromBoard(dart)).toMatchObject({
      label: "T20",
      approximate: true,
      point: { x: 0, y: -103.4 },
    });
    expect(fromBoard({ ...dart, score: 50, segment: 25, multiplier: 2 }).point.y).toBeCloseTo(
      0,
    );
    expect(fromBoard({ ...dart, score: 0 })).toBe(miss);
    expect(
      [
        shot({ x: 0, y: -103 }),
        shot({ x: 166, y: 0 }),
        shot({ x: -86, y: 0 }),
        shot(origin),
        shot({ x: 173, y: 2 }),
      ].map((d) => d.label),
    ).toEqual(["T20", "D6", "S11", "BULL", "MISS"]);
  });
});

describe("Fleet Hunter combat", () => {
  it("allows three darts, counts each hit only until a ship sinks and scores friendly fire", () => {
    const start = setup();
    const first = shoot(start, 0, 2);
    expect(lastShot(first)).toMatchObject({ friendly: true, ship: { damage: 1 } });
    expect(active(first)).toMatchObject({ ships: 3, points: 1, throws: 1 });
    const second = shoot(first, 0, 2);
    expect(active(second)).toMatchObject({ ships: 2, points: 2, throws: 2 });
    const third = shoot(second, 0, 2);
    expect(active(third)).toMatchObject({ ships: 2, points: 2, throws: 3 });
    expect(lastShot(third).ship).toBeUndefined();
    expect(turnOver(third)).toBe(true);
    expect(fire(third, miss)).toBe(third);
    expect(takeout(third).current).toBe(1);
    expect(active(start).ships).toBe(3);
    expect(takeout(start)).toBe(start);
  });
  it("finishes a solo fleet in six accurate darts and can reverse a winning shot", () => {
    let game = setup(1);
    for (let i = 1; i <= 3; i++) {
      game = shoot(game, 0, 3);
      expect(lastShot(game).friendly).toBe(false);
      expect(active(game).ships).toBe(i === 3 ? 2 : 3);
    }
    game = takeout(game);
    expect(game.round).toBe(2);
    game = shoot(shoot(game, 0, 2), 0, 2);
    expect(winner(game)).toBeUndefined();
    game = shoot(game, 0, 1);
    expect(winner(game)).toMatchObject({ ships: 0, throws: 6, points: 6 });
    expect(takeout(game)).toBe(game);
    const live = correct(game, 2, miss);
    expect(winner(live)).toBeUndefined();
    expect(active(live)).toMatchObject({ ships: 1, throws: 6, points: 5 });
  });
  it("skips eliminated captains, even on their own first dart, and ranks by survival over points", () => {
    let game = setup(3);
    // All three players damage their own ships in the opening round.
    for (let i = 0; i < 3; i++) game = takeout(shoot(shoot(shoot(game, i, 3), i, 3), i, 3));
    for (let i = 0; i < 2; i++) game = takeout(shoot(shoot(game, i, 2), i, 2));
    game = takeout(fire(game, miss));
    game = shoot(game, 0, 1);
    expect(lastShot(game)).toMatchObject({ eliminated: true, friendly: true });
    expect(turnOver(game)).toBe(true);
    expect(winner(game)).toBeUndefined();
    game = takeout(game);
    expect(active(game).id).toBe("1");
    game = takeout(fire(game, miss));
    game = takeout(fire(game, miss));
    expect(active(game).id).toBe("1");
    game = shoot(game, 1, 1);
    expect(winner(game).id).toBe("2");
    expect(standings(game).map((p) => p.id)).toEqual(["2", "1", "0"]);
    expect(standings(game)[0].points).toBeLessThan(standings(game)[1].points);
  });
  it("replays later shots from the selected point and preserves takeout and the original draw", () => {
    const original = setup();
    const visit = shoot(shoot(fire(original, miss), 1, 2), 1, 2);
    const next = takeout(visit);
    const changed = correct(
      next,
      0,
      shot(visit.ships.find((s) => s.owner === 1 && s.kind === 2)),
    );
    expect(edited(changed)).toEqual([1, 2, 0]);
    expect(changed.current).toBe(1);
    expect(changed.players[0].points).toBe(2);
    expect(changed.players[1].ships).toBe(2);
    expect(changed.ships.map((s) => s.x)).toEqual(original.ships.map((s) => s.x));
    expect(edited(next)).toEqual([0, 1, 2]);
    function edited(state: Battle) {
      return editableVisit(state).darts.map((d) => d.ship?.damage ?? 0);
    }
  });
  it("aims Dartbot at an enemy with a difficulty-dependent spread", () => {
    const game = setup();
    game.players[0].botLevelId = 1;
    const low = botDart(game, () => 0.5);
    game.players[0].botLevelId = 20;
    const high = botDart(game, () => 0.5);
    const enemy = game.ships.filter((s) => s.owner === 1)[1];
    expect(distance(high.point, enemy)).toBeLessThan(distance(low.point, enemy));
    expect(distance(high.point, enemy)).toBeCloseTo(
      getDartbotLevel(20).spreadMm * Math.sqrt(-2 * Math.log(0.5)),
    );
    expect(botDart(game, () => 0.999999).point).toBeTruthy();
  });
});
