import { describe, expect, it } from "vitest";
import { botShot, suggest } from "./aim";
import {
  bowl,
  edit,
  frameOf,
  makeRoll,
  rackOf,
  scorecard,
  standings,
  startGame,
  takeout,
  undo,
  visitOver,
  type Frame,
  type Game,
} from "./game";
import {
  boardShot,
  count,
  difficulties,
  fullRack,
  lineFor,
  makeLanes,
  miss,
  pathX,
  pins,
  recommended,
  release,
  shotAt,
} from "./lane";
import { simulate } from "./physics";
import { needsEntry, reduceSession, session, type Input } from "./session";

const players = ["Max", "Freja"].map((name) => ({ id: name, name, color: "" }));
const lanes = makeLanes(3, "classic");
const start = (count = 1) => startGame(players.slice(0, count), lanes);
const shot = recommended(lanes[0], fullRack);
function frame(...values: number[]) {
  const balls: Frame = [];
  for (const n of values) {
    const after = rackOf(balls) >> n;
    balls.push(makeRoll(balls, n ? shot : miss, after));
  }
  return balls;
}
function visit(game: Game, ...values: number[]) {
  return takeout(frame(...values).reduce(bowl, game));
}
function process(game: Game, inputs: Input[]) {
  let state = session(game);
  for (const input of inputs) state = reduceSession(state, { type: "receive", input });
  for (const _ of inputs) {
    state = reduceSession(state, { type: "process" });
    if (state.play) state = reduceSession(state, { type: "settle", play: state.play });
  }
  return state;
}

describe("Bowling scores", () => {
  it("counts a perfect game and the shorter equivalents without bonus frames", () => {
    for (const n of [3, 5, 10] as const) {
      let game = startGame([players[0]], makeLanes(n, "classic"));
      for (let i = 0; i < n - 1; i++) game = visit(game, 10);
      game = visit(game, 10, 10, 10);
      const result = scorecard(game.players[0].frames);
      expect(game.complete).toBe(true);
      expect(result.total).toBe(30 * n);
      expect(result.strikes).toBe(n + 2);
      expect(result.totals).toEqual(Array.from({ length: n }, (_, j) => 30 * (j + 1)));
    }
  });

  it("awards 150 for all fives and 90 for nine and a miss", () => {
    expect(
      scorecard([...Array.from({ length: 9 }, () => frame(5, 5)), frame(5, 5, 5)]),
    ).toMatchObject({ total: 150, spares: 10 });
    expect(scorecard(Array.from({ length: 10 }, () => frame(9, 0))).total).toBe(90);
  });

  it("scores a mixed ten-frame game, including unresolved bonus deliveries", () => {
    const mixed = [
      frame(10),
      frame(7, 3),
      frame(9, 0),
      frame(10),
      frame(0, 8),
      frame(8, 2),
      frame(0, 6),
      frame(10),
      frame(10),
      frame(10, 8, 1),
    ];
    expect(scorecard(mixed).totals).toEqual([20, 39, 48, 66, 74, 84, 90, 120, 148, 167]);
    expect(scorecard([frame(10), frame(10), []])).toMatchObject({
      total: 30,
      totals: [null, null, null],
    });
    expect(scorecard([frame(10), frame(10), frame(7)])).toMatchObject({
      total: 51,
      totals: [27, null, null],
    });
  });

  it("distinguishes spares from fresh racks in the final frame", () => {
    const marks = (...values: number[]) =>
      frame(...values)
        .map((ball) => ball.mark)
        .join("");
    expect(marks(0, 10, 10)).toBe("–/X");
    expect(marks(10, 0, 10)).toBe("X–/");
    expect(marks(10, 10, 0)).toBe("XX–");
    expect(marks(10, 4, 6)).toBe("X4/");
    expect(frame(10, 4, 6)[2].before).toBe(frame(10, 4)[1].after);
  });

  it("only switches on a finished frame and handles final bonus balls and ties", () => {
    const first = visit(start(2), 8);
    expect(first.current).toBe(0);
    let game = takeout(bowl(first, frame(8, 2)[1]));
    expect(game.current).toBe(1);
    game = visit(game, 8, 2);
    game = visit(visit(game, 0, 0), 0, 0);
    game = visit(game, 10, 3);
    expect(visitOver(game)).toBe(false);
    game = takeout(bowl(game, frame(10, 3, 7)[2]));
    expect(game.complete).toBe(false);
    game = visit(game, 1, 9);
    expect(visitOver(game)).toBe(false);
    game = takeout(bowl(game, frame(1, 9, 10)[2]));
    expect(game.complete).toBe(true);
    expect(standings(game).map((s) => s.rank)).toEqual([1, 1]);
  });

  it("replays later rolls on correction and can reopen a handed-off strike", () => {
    const next = process(start(2), [shot, "clear"]).game;
    expect(next.current).toBe(1);
    const fixed = edit(next, 0, miss);
    expect(fixed.current).toBe(0);
    expect(frameOf(fixed)[0].fallen).toBe(0);
    expect(visitOver(fixed)).toBe(false);
    const spare = process(fixed, [shot, "clear"]).game;
    expect(spare.players[0].frames[0][1].mark).toBe("/");
    expect(edit(spare, 0, shot)).toEqual(next);
    expect(undo(spare)).toEqual(fixed);
  });

  it("removes a final fill ball when a correction turns a spare into an open frame", () => {
    let game = visit(visit(start(), 0, 0), 0, 0);
    game = visit(game, 0, 10, 10);
    expect(game.complete).toBe(true);
    const fixed = edit(game, 1, miss);
    expect(fixed.complete).toBe(true);
    expect(frameOf(fixed)).toHaveLength(2);
    expect(scorecard(fixed.players[0].frames).total).toBe(0);
    expect(undo(fixed).complete).toBe(false);
  });

  it("keeps an unread dart in front of later inputs and drops extra throws after a strike", () => {
    const pending = process(start(2), ["unread", miss, "clear", miss]);
    expect(needsEntry(pending)).toBe(true);
    const fixed = reduceSession(pending, { type: "fill", shot });
    const final = process(fixed.game, fixed.pending);
    expect(final.pending).toEqual([]);
    expect(final.game.current).toBe(1);
    expect(final.game.players[0].frames[0]).toHaveLength(1);
    expect(frameOf(final.game)[0].mark).toBe("–");
  });

  it("replays the recorded clip without adding another roll or changing turns", () => {
    const state = process(start(2), [shot, "clear"]);
    const watching = reduceSession(state, { type: "replay" });
    expect(watching.play.replay).toBe(true);
    expect(watching.play.flight).toBe(state.last.flight);
    const done = reduceSession(watching, { type: "settle", play: watching.play });
    expect(done.game).toBe(state.game);
  });
});

describe("Darts and pin physics", () => {
  it("uses the measured coordinates, with a bed-centre fallback and a zero for misses", () => {
    const dart = {
      score: 20,
      multiplier: 1 as const,
      label: "S20",
      isDouble: false,
      segment: 20,
    };
    expect(
      boardShot({ ...dart, point: { x: 104.15, y: 33.6, distance: 136.26 } }).x,
    ).toBeCloseTo(0.05);
    expect(boardShot(dart)).toMatchObject({ label: "S20", y: -133 / 170, estimated: true });
    const treble = { ...dart, score: 60, multiplier: 3 as const, label: "T20" };
    expect(boardShot(treble)).toMatchObject({ ...shot, estimated: true });
    const measured = boardShot({
      ...treble,
      point: { x: 100, y: 100 - (83 * 103.4) / 170, distance: 103.4 },
    });
    expect(simulate(lanes[0], measured, fullRack, false).after).toBe(0);
    expect(simulate(lanes[0], boardShot(dart), fullRack, false).after).not.toBe(0);
    expect(boardShot({ ...dart, score: 0 })).toEqual(miss);
    expect(boardShot({ ...dart, score: 50, segment: 25 }).x).toBe(0);
  });

  it("changes speed with the radius and line with horizontal displacement", () => {
    const [lane] = lanes;
    const slow = lineFor(lane, shotAt(0, -0.1));
    const fast = lineFor(lane, shotAt(0, -0.98));
    expect(fast.power).toBe(1);
    expect(fast.speed).toBeGreaterThan(slow.speed * 2);
    expect(pathX(fast, release)).toBe(0);
    expect(lineFor(lane, shotAt(-0.2, -0.7)).entry).toBeLessThan(
      lineFor(lane, shotAt(0.2, -0.7)).entry,
    );
    expect(lineFor(lane, shotAt(0.2, 0.7)).speed).toBe(lineFor(lane, shotAt(0.2, -0.7)).speed);
  });

  it("rolls into gutters, banks off easy bumpers and leaves standing pins unchanged on misses", () => {
    const wide = shotAt(0.93, 0);
    const gutter = simulate(lanes[0], wide, fullRack);
    expect(gutter.after).toBe(fullRack);
    expect(gutter.line.gutter).toBe(true);
    const safe = simulate({ ...lanes[0], difficulty: "easy" }, wide, fullRack);
    expect(safe.line.rail).toBe(true);
    expect(count(safe.after)).toBeLessThan(10);
    expect(simulate(lanes[0], miss, 73).after).toBe(73);
  });

  it("keeps the exact centre of T20 in the strike pocket in every frame, including bonus balls", () => {
    const sweetSpot = shotAt(0, -103.4 / 170);
    expect(sweetSpot.label).toBe("T20");
    for (const difficulty of difficulties) {
      const lanes = makeLanes(10, difficulty);
      let game = startGame(players, lanes);
      for (const lane of lanes) {
        expect(suggest(lane, fullRack)).toEqual(sweetSpot);
        expect(simulate(lane, sweetSpot, fullRack, false).after).toBe(0);
      }
      for (let f = 0; f < 10; f++)
        for (let i = 0; i < 2; i++) {
          game = process(
            game,
            f === 9 ? [sweetSpot, sweetSpot, sweetSpot, "clear"] : [sweetSpot, "clear"],
          ).game;
        }
      expect(standings(game).map((p) => p.total)).toEqual([300, 300]);
    }
  });

  it("aims at every remaining lone pin, including both back corners", () => {
    for (const difficulty of difficulties) {
      const lane = makeLanes(3, difficulty)[0];
      for (const { bit, x } of pins) {
        const aim = suggest(lane, bit);
        expect(simulate(lane, aim, bit, false).after).toBe(0);
        if (Math.abs(x) > 0.4) {
          expect(Math.sign(aim.x)).toBe(Math.sign(x));
          expect(aim.label).not.toBe("T20");
          expect(simulate(lane, shot, bit, false).after).toBe(bit);
        }
      }
    }
  });

  it("keeps the physics independent of presentation and never revives a fallen pin", () => {
    for (const x of [-0.5, -0.23, 0.01, 0.29, 0.53]) {
      const aim = shotAt(x, -0.62);
      const flight = simulate(lanes[1], aim, 0b1111101001);
      expect(flight.after).toBe(simulate(lanes[1], aim, flight.before, false).after);
      expect(flight.after & ~flight.before).toBe(0);
      for (const pose of flight.frames.flat()) {
        if (pose) expect(Object.values(pose).every(Number.isFinite)).toBe(true);
      }
    }
    const strike = simulate(lanes[0], shot, fullRack);
    expect(strike.contacts.some((e) => e.kind === "pin")).toBe(true);
    expect(strike.frames.some((f) => f[0].x < -0.05 && f[0].qw < 0.97)).toBe(true);
    expect(strike.frames.some((f) => f.slice(0, 10).some((p) => p.y > 0.18))).toBe(true);
  });

  it("aims Dartbot with the same shot model and level-dependent spread", () => {
    expect(botShot(shot, 20, () => 0)).toEqual(shot);
    const weak = botShot(shot, 1, () => 0.4);
    const strong = botShot(shot, 20, () => 0.4);
    expect(Math.abs(weak.x)).toBeGreaterThan(Math.abs(strong.x));
  });
});

it("applies a prepared roll once and keeps later throws and takeout in order", () => {
  const game = start(2);
  const queued = [miss, shot, "clear" as const].reduce(
    (state, input) => reduceSession(state, { type: "receive", input }), session(game),
  );
  const flight = simulate(lanes[0], miss, fullRack);
  const prepared = { game, shot: miss, flight, guide: suggest(lanes[0], fullRack) };
  const process = { type: "process" as const, prepared };
  const result = reduceSession(queued, process);
  expect(result.play).toEqual(reduceSession(queued, { type: "process" }).play);
  expect(result.pending).toEqual([shot, "clear"]);
  expect(reduceSession(result, process)).toBe(result);
  const settled = reduceSession(result, { type: "settle", play: result.play! });
  expect(reduceSession(settled, process)).toBe(settled);
  const restarted = { ...queued, game: start(2) };
  expect(reduceSession(restarted, process)).toBe(restarted);
});
