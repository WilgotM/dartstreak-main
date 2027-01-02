import { describe, expect, it } from "vitest";
import { boardShot, miss, shotAt } from "../dartPosition";
import { botShot, current, ringPoints, scoreEnd, standings, startGame, takeout } from "./game";
import { distance, halfWidth, radius, release, sample, slide, type Stone } from "./physics";
import { needsEntry, reduceSession, session, timing, type Input } from "./session";

const players = ["Kit", "Raj", "My"].map((name) => ({ id: name, name, color: "" }));
const stone = (player: number, x: number, z = 0): Stone => ({ player, x, z, angle: 0 });
const bull = shotAt(0, 0);
const first = startGame(players, 3, "party");
const send = (s: ReturnType<typeof session>, input: Input) => reduceSession(s, { type: "receive", input });
const next = (s: ReturnType<typeof session>) => reduceSession(s, { type: "process" });
function drain(s: ReturnType<typeof session>) {
  while (s.play || (s.pending.length && !needsEntry(s)))
    s = s.play ? reduceSession(s, { type: "settle", play: s.play }) : next(s);
  return s;
}

describe("Curling sheet", () => {
  it("uses the board coordinates and falls back to the middle of a reported bed", () => {
    const dart = { score: 60, segment: 20, isDouble: false, multiplier: 3 as const, label: "T20" };
    expect(boardShot(dart).y).toBeCloseTo(-103.4 / 170);
    const shot = boardShot({ ...dart, point: { x: 102, y: 51, distance: 100 } });
    expect(shot.x).toBeCloseTo(2 / 83);
    expect(shot.y).toBeCloseTo(-49 / 83);
    expect(slide([], 0, shot).delivered.z).toBeCloseTo(-49 * 2.85 / 83);
  });

  it("curls into the button, has a deterministic finish and replays at arbitrary times", () => {
    const flight = slide([], 0, bull);
    const cursor = stone(0, 0);
    expect(sample(flight, 0, 0, cursor).z).toBe(release);
    expect(sample(flight, flight.duration * 0.3, 0, cursor).x).toBeGreaterThan(0.35);
    for (const hz of [25, 50, 60, 120]) {
      for (let i = 0; i <= Math.ceil(flight.duration * hz); i++)
        sample(flight, i / hz, 0, cursor);
      expect(distance(cursor)).toBeCloseTo(0);
    }
    expect(flight.delivered).toEqual(slide([], 0, bull).delivered);
    expect(ringPoints(flight.delivered)).toBe(5);
    expect(slide([], 0, shotAt(-0.2, 0.16)).delivered.x).toBeCloseTo(-0.57);
    expect(slide([], 0, shotAt(0, 0.83)).delivered.z).toBeGreaterThan(2);
  });

  it("transfers momentum down a line and records contact and exit times in order", () => {
    const setup = [stone(1, 0, 0.32), stone(2, 0, -0.15), stone(0, 0, -0.62)];
    const copy = structuredClone(setup);
    const flight = slide(setup, 0, shotAt(-0.158, -0.78));
    expect(flight.hits.length).toBeGreaterThan(1);
    expect(flight.hits.map((h) => h.time)).toEqual(flight.hits.map((h) => h.time).sort((a, b) => a - b));
    expect(setup).toEqual(copy);
    expect(flight.stones[0]).not.toEqual(setup[0]);
    const outside = slide([], 1, shotAt(0.97, 0));
    expect(outside.hits.at(-1)?.out).toBe(true);
    expect(outside.delivered).toBeNull();
    const exit = sample(outside, outside.duration, 0, stone(1, 0));
    expect(exit.z).toBeCloseTo(outside.hits.at(-1).z);
    expect(exit.angle).toBeNaN();
    expect(Number.isFinite(sample(outside, outside.duration - 0.001, 0, exit).angle)).toBe(true);
    expect(slide([], 1, shotAt(0, -0.99)).stones).toHaveLength(0);
    expect(slide(setup, 0, miss).stones).toBe(setup);
  });

  it("keeps a busy eight-player sheet finite, separated, and inside the rails", () => {
    let stones: Stone[] = [];
    for (let i = 0; i < 24; i++) {
      const shot = shotAt(0.27 * Math.sin(i * 2.3), 0.26 * Math.cos(i * 1.7));
      const flight = slide(stones, Math.floor(i / 3), shot);
      expect(flight.duration).toBeLessThan(6);
      stones = flight.stones;
      for (const [j, s] of stones.entries()) {
        expect(Math.abs(s.x) + radius).toBeLessThanOrEqual(halfWidth);
        expect(Number.isFinite(s.z + s.angle)).toBe(true);
        for (const other of stones.slice(j + 1))
          expect(Math.hypot(s.x - other.x, s.z - other.z)).toBeGreaterThan(2 * radius - 0.018);
      }
    }
  });
});

describe("End scoring", () => {
  it("scores all rings and lets a later collision take a point away", () => {
    const onIce = [stone(0, 0), stone(1, 0.6), stone(1, -1.2), stone(2, 1.7), stone(0, 2.11)];
    expect(scoreEnd("party", 3, onIce)).toEqual([5, 5, 1]);
    expect(scoreEnd("classic", 3, onIce)).toEqual([1, 0, 0]);
    expect(scoreEnd("party", 2, slide([stone(0, 0)], 1, bull).stones)[0]).toBeLessThan(5);
  });
  it("counts biters in classic, excludes equal distances and blanks a tied centre", () => {
    expect(scoreEnd("classic", 2, [stone(0, 2)])).toEqual([1, 0]);
    expect(scoreEnd("classic", 2, [stone(0, -0.8), stone(1, 0.8)])).toEqual([0, 0]);
    expect(scoreEnd("classic", 3, [stone(2, -0.3), stone(2, 0.4), stone(1, 0.9), stone(2, -1.4)])).toEqual([0, 0, 2]);
  });
  it("rotates the first player, clears the ice, and finishes without double counting", () => {
    let game = { ...startGame(players, 3, "classic"), stones: [stone(1, 0)] };
    const order: number[] = [];
    for (let i = 0; i < 9; i++) {
      order.push(current(game));
      game = takeout({ ...game, count: 3 });
      if (i === 2) expect(game.stones).toEqual([]);
    }
    expect(order).toEqual([0, 1, 2, 1, 2, 0, 2, 0, 1]);
    expect(game.complete).toBe(true);
    expect(game.history).toEqual([[0, 1, 0], [0, 0, 0], [0, 0, 0]]);
    expect(standings(game).map((s) => [s.index, s.total, s.rank])).toEqual([[1, 1, 1], [0, 0, 2], [2, 0, 2]]);
  });
});

describe("Curling visit queue", () => {
  it("keeps quick throws, takeout and the next player's dart in arrival order", () => {
    const busy = next(send(session(first), bull));
    const s = [miss, miss, "clear", shotAt(0.2, 0)].reduce(send, busy);
    expect(next(s)).toBe(s);
    const done = drain(s);
    expect(current(done.game)).toBe(1);
    expect(done.game.count).toBe(1);
    expect(done.game.stones.map((p) => p.player)).toEqual([0, 1]);
    expect(takeout(done.game)).toBe(done.game);
  });

  it("waits for unread entries on manual devices and restores the previous throw on undo", () => {
    let s = drain([bull, "unread", miss, "clear"].reduce(send, session(first)));
    expect(needsEntry(s)).toBe(true);
    s = drain(reduceSession(s, { type: "fill", shot: miss }));
    expect(current(s.game)).toBe(1);
    s = reduceSession(s, { type: "undo" });
    expect(s.game.count).toBe(2);
    expect(current(s.game)).toBe(0);
    expect(s.game.stones).toHaveLength(1);
  });

  it("never rescores a replay or accepts stale callbacks after restart", () => {
    const s = drain([miss, miss, bull, "clear"].reduce(send, session(startGame(players.slice(0, 1), 1, "party"))));
    expect(s.game.complete).toBe(true);
    expect(standings(s.game)[0].total).toBe(5);
    const replay = reduceSession(s, { type: "replay" });
    expect(replay.play.replay).toBe(true);
    expect(timing(replay.play, false).speed).toBeLessThan(1);
    expect(timing(replay.play, true).duration).toBeLessThan(1000);
    expect(drain(replay).game).toBe(s.game);
    const fresh = session(first);
    expect(reduceSession(fresh, { type: "settle", play: replay.play })).toBe(fresh);
    expect(reduceSession(fresh, { type: "reveal", play: replay.play })).toBe(fresh);
  });

  it("does not feed real throws to Dartbot and uses the selected accuracy level", () => {
    const start = startGame([players[0], { ...players[1], botLevelId: 20 }], 1, "party");
    const s = drain([miss, miss, bull, "clear", bull].reduce(send, session(start)));
    expect(current(s.game)).toBe(1);
    expect(s.game.count).toBe(0);
    const aim = botShot(s.game, () => 0);
    const varied = botShot(s.game, () => 0.5);
    expect(aim).not.toEqual(varied);
    expect(Math.abs(aim.x - varied.x)).toBeLessThan(0.04);
  });
});
